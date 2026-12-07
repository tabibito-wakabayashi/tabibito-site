// 何本かの動画を、決まった秒数ずつ順につないだサイト用の動画（ループの継ぎ目なし・音声なし）と、最初の場面の静止画を作る。
//
// 1 本あたり <slot> コマ。次の動画へは、その最後の <fade> コマで重ねながら切り替える（クロスフェード）。
// 最後の動画から最初の動画へも同じように重ねるので、ループの継ぎ目が出ない。
// 各動画は <start> 秒から <slot + fade> コマ分を使う（重ねる分だけ先の場面まで要る）。
// 元動画の fps が違っていても、出力の fps に合わせて一番近い時刻のコマを使う（59.94 fps なら 1 コマおき）。
//
// usage: make_reel <out.mp4> <poster.jpg> <outW> <outH> <fps> <slot> <fade> <bitrate|qQuality> <jpegQuality>
//                  <clip> <start> <cropX> <cropY> <cropW> <cropH>  [<clip> <start> <cropX> ... をくり返す]
//   切り抜き（crop）は元動画の上での左上原点の座標。出力の縦横比に合わせておく。
//   引いて広く映したいときは、切り抜きを元動画の下端より下まで取ってよい（左右と上ははみ出さないこと）。
//   元動画が足りない下の部分は白にし、その手前（出力の高さの kFadeToWhite 分）から白へなめらかにぼかす。
// 環境変数 STILLS（例: STILLS=120,180）を付けると、出力のその番号のコマも静止画にする。名前は静止画の名前に
//   -2・-3 … を付けたもの（poster.jpg なら poster-2.jpg・poster-3.jpg）。1 コマ目の静止画（poster.jpg）は常に作る。
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreImage/CoreImage.h>
#import <ImageIO/ImageIO.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static CIContext *ctx;
static int W, H;
/// 切り抜きが元動画の下端より下まであるとき、白へぼかす長さ（出力の高さに対する割合）
static const double kFadeToWhite = 0.14;

/// 1 コマを sRGB の JPEG にする（品質 q は 0〜1）
static void writeJPEG(CIImage *frame, NSString *path, double q) {
    CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGImageRef cg = [ctx createCGImage:frame fromRect:CGRectMake(0, 0, W, H) format:kCIFormatRGBA8 colorSpace:srgb];
    CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:path],
                                                              (__bridge CFStringRef)UTTypeJPEG.identifier, 1, NULL);
    CGImageDestinationAddImage(d, cg, (__bridge CFDictionaryRef)@{(id)kCGImageDestinationLossyCompressionQuality: @(q)});
    CGImageDestinationFinalize(d);
    CFRelease(d); CGImageRelease(cg); CGColorSpaceRelease(srgb);
}

static void tag709(CVPixelBufferRef pb) {
    CVBufferSetAttachment(pb, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
}

/// 1 本の動画から、出力の fps で 1 コマずつ（切り抜いて出力の大きさにしたものを）取り出す
@interface Clip : NSObject
- (instancetype)initWithPath:(NSString *)path start:(double)start crop:(CGRect)crop fps:(int)fps frames:(int)frames;
- (CIImage *)next;
@end

@implementation Clip {
    AVAssetReader *_reader;
    AVAssetReaderTrackOutput *_output;
    CMSampleBufferRef _cur, _peek;
    CGRect _crop;       // Core Image の座標（左下原点）
    double _start;
    int _fps, _served;
    CIImage *_prepared;
    double _preparedPTS;
    NSString *_name;
}

- (instancetype)initWithPath:(NSString *)path start:(double)start crop:(CGRect)crop fps:(int)fps frames:(int)frames {
    if (!(self = [super init])) return nil;
    _name = path.lastPathComponent;
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:path] options:@{AVURLAssetPreferPreciseDurationAndTimingKey: @YES}];
    AVAssetTrack *track = [[asset tracksWithMediaType:AVMediaTypeVideo] firstObject];
    if (!track) { fprintf(stderr, "%s: 映像がありません\n", path.UTF8String); exit(1); }
    double need = (double)frames / fps;
    double dur = CMTimeGetSeconds(asset.duration);
    if (start + need > dur + 0.02) {
        fprintf(stderr, "%s: %.2f 秒から %.2f 秒分が要りますが、動画は %.2f 秒しかありません\n", _name.UTF8String, start, need, dur);
        exit(1);
    }
    double srcW = track.naturalSize.width, srcH = track.naturalSize.height;
    if (crop.origin.x < 0 || crop.origin.y < 0 || CGRectGetMaxX(crop) > srcW || crop.origin.y >= srcH) {
        fprintf(stderr, "%s: 切り抜きが元動画の左右・上からはみ出しています（下へはみ出すのはよい）\n", _name.UTF8String);
        exit(1);
    }
    _crop = CGRectMake(crop.origin.x, srcH - crop.origin.y - crop.size.height, crop.size.width, crop.size.height);
    _start = start; _fps = fps;
    _preparedPTS = NAN;
    _reader = [AVAssetReader assetReaderWithAsset:asset error:nil];
    // 少し前から読む（start ちょうどのコマを確実に含めるため）
    double from = MAX(0, start - 0.1);
    _reader.timeRange = CMTimeRangeMake(CMTimeMakeWithSeconds(from, 60000), CMTimeMakeWithSeconds(start - from + need + 0.2, 60000));
    _output = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:@{
        (id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_64RGBAHalf),
        (id)kCVPixelBufferIOSurfacePropertiesKey: @{}}];
    _output.alwaysCopiesSampleData = NO;
    [_reader addOutput:_output];
    if (![_reader startReading]) { fprintf(stderr, "%s: 読めません %s\n", _name.UTF8String, _reader.error.description.UTF8String); exit(1); }
    return self;
}

- (CMSampleBufferRef)read {
    CMSampleBufferRef sb;
    while ((sb = [_output copyNextSampleBuffer])) {
        if (CMSampleBufferGetImageBuffer(sb)) return sb;
        CFRelease(sb);
    }
    return NULL;
}

static double pts(CMSampleBufferRef sb) { return CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb)); }

- (CIImage *)next {
    double t = _start + (double)_served / _fps;
    if (!_cur) _cur = [self read];
    if (!_cur) { fprintf(stderr, "%s: コマが足りません（%d コマ目）\n", _name.UTF8String, _served); exit(1); }
    for (;;) {
        if (!_peek) _peek = [self read];
        if (!_peek || fabs(pts(_peek) - t) >= fabs(pts(_cur) - t)) break;
        CFRelease(_cur);
        _cur = _peek;
        _peek = NULL;
    }
    _served++;
    if (_prepared && pts(_cur) == _preparedPTS) return _prepared;   // 元のコマが同じなら作り直さない
    _preparedPTS = pts(_cur);
    _prepared = [self prepare:CMSampleBufferGetImageBuffer(_cur)];
    return _prepared;
}

/// 切り抜いて出力の大きさにする（データは自前のバッファに描いて持つ。元のコマはすぐ手放せる）
- (CIImage *)prepare:(CVPixelBufferRef)pb {
    CIImage *img = [CIImage imageWithCVPixelBuffer:pb options:@{kCIImageColorSpace: [NSNull null]}];
    // 切り抜いた範囲の外は端の色で埋めてから縮める（縮小フィルターが外の透明を拾って端が暗くならないように）
    img = [[[img imageByCroppingToRect:_crop] imageByClampingToExtent]
            imageByApplyingTransform:CGAffineTransformMakeTranslation(-_crop.origin.x, -_crop.origin.y)];
    CIFilter *lz = [CIFilter filterWithName:@"CILanczosScaleTransform"];
    [lz setValue:img forKey:kCIInputImageKey];
    [lz setValue:@(H / _crop.size.height) forKey:kCIInputScaleKey];
    [lz setValue:@((W / _crop.size.width) / (H / _crop.size.height)) forKey:kCIInputAspectRatioKey];
    CIImage *scaled = [lz.outputImage imageByCroppingToRect:CGRectMake(0, 0, W, H)];
    // 切り抜きが元動画の下端より下まであるとき（引いて映す）: 足りない下の部分（端の色を引き伸ばしてある）は白にし、
    // その手前から白へなめらかにぼかす。_crop は左下原点なので、下にはみ出した分だけ origin.y が負になる
    if (_crop.origin.y < 0) {
        double edge = -_crop.origin.y * (H / _crop.size.height);   // 出力の上で、元動画の下端が来る高さ（下から）
        CIFilter *g = [CIFilter filterWithName:@"CISmoothLinearGradient"];
        [g setValue:[CIVector vectorWithX:0 Y:edge] forKey:@"inputPoint0"];
        [g setValue:[CIVector vectorWithX:0 Y:edge + H * kFadeToWhite] forKey:@"inputPoint1"];
        [g setValue:[CIColor colorWithRed:1 green:1 blue:1 alpha:1] forKey:@"inputColor0"];
        [g setValue:[CIColor colorWithRed:1 green:1 blue:1 alpha:0] forKey:@"inputColor1"];
        scaled = [[g.outputImage imageByCroppingToRect:CGRectMake(0, 0, W, H)] imageByCompositingOverImage:scaled];
    }
    CVPixelBufferRef own = NULL;
    CVPixelBufferCreate(NULL, W, H, kCVPixelFormatType_64RGBAHalf, (__bridge CFDictionaryRef)@{(id)kCVPixelBufferIOSurfacePropertiesKey: @{}}, &own);
    [ctx render:scaled toCVPixelBuffer:own bounds:CGRectMake(0, 0, W, H) colorSpace:nil];
    CIImage *res = [CIImage imageWithCVPixelBuffer:own options:@{kCIImageColorSpace: [NSNull null]}];
    CVPixelBufferRelease(own);
    return res;
}

- (void)dealloc {
    if (_cur) CFRelease(_cur);
    if (_peek) CFRelease(_peek);
    [_reader cancelReading];
}
@end

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc < 16 || (argc - 10) % 6 != 0) {
            fprintf(stderr, "usage: make_reel out.mp4 poster.jpg outW outH fps slot fade bitrate|qQuality jpegQ  clip start cropX cropY cropW cropH  [clip ...]\n");
            return 1;
        }
        NSURL *outURL = [NSURL fileURLWithPath:@(argv[1])];
        NSString *posterPath = @(argv[2]);
        W = atoi(argv[3]); H = atoi(argv[4]);
        int fps = atoi(argv[5]), slot = atoi(argv[6]), fade = atoi(argv[7]);
        // 画質の指定: 数字ならビットレート（bps）、q0.6 のように q を付けると画質の目安（0〜1。場面の難しさに応じて量が変わる）
        BOOL byQuality = argv[8][0] == 'q';
        double rate = atof(byQuality ? argv[8] + 1 : argv[8]);
        double jpegQ = atof(argv[9]);
        if (fade < 0 || fade >= slot) { fprintf(stderr, "fade は 0 以上、slot より小さく\n"); return 1; }
        // 1 コマ目のほかに静止画にするコマ（環境変数 STILLS。カンマ区切りの番号）
        NSMutableArray<NSNumber *> *stills = [NSMutableArray array];
        const char *stillsEnv = getenv("STILLS");
        if (stillsEnv && *stillsEnv) {
            for (NSString *s in [@(stillsEnv) componentsSeparatedByString:@","]) {
                int f = s.intValue;
                if (f <= 0 || f >= slot * (int)((argc - 10) / 6)) { fprintf(stderr, "STILLS の %s は 1 以上、全体のコマ数より小さく\n", s.UTF8String); return 1; }
                [stills addObject:@(f)];
            }
        }
        NSString *stillBase = [posterPath stringByDeletingPathExtension], *stillExt = posterPath.pathExtension;

        ctx = [CIContext contextWithOptions:@{kCIContextWorkingColorSpace: [NSNull null], kCIContextOutputColorSpace: [NSNull null],
                                              kCIContextWorkingFormat: @(kCIFormatRGBAh)}];
        NSMutableArray<Clip *> *clips = [NSMutableArray array];
        for (int a = 10; a < argc; a += 6) {
            CGRect crop = CGRectMake(atof(argv[a + 2]), atof(argv[a + 3]), atof(argv[a + 4]), atof(argv[a + 5]));
            if (fabs(crop.size.width / crop.size.height - (double)W / H) > 0.01) {
                fprintf(stderr, "%s: 切り抜きの縦横比が出力と違います\n", argv[a]);
                return 1;
            }
            [clips addObject:[[Clip alloc] initWithPath:@(argv[a]) start:atof(argv[a + 1]) crop:crop fps:fps frames:slot + fade]];
        }
        int n = (int)clips.count;

        [[NSFileManager defaultManager] removeItemAtURL:outURL error:nil];
        AVAssetWriter *writer = [AVAssetWriter assetWriterWithURL:outURL fileType:AVFileTypeMPEG4 error:nil];
        writer.shouldOptimizeForNetworkUse = YES;   // 再生に要る情報を先頭に置く（読み込みながら再生を始められる）
        AVAssetWriterInput *win = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:@{
            AVVideoCodecKey: AVVideoCodecTypeH264, AVVideoWidthKey: @(W), AVVideoHeightKey: @(H),
            AVVideoColorPropertiesKey: @{AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                                         AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                                         AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2},
            AVVideoCompressionPropertiesKey: @{byQuality ? AVVideoQualityKey : AVVideoAverageBitRateKey: @(rate),
                                               AVVideoMaxKeyFrameIntervalKey: @(slot),
                                               AVVideoExpectedSourceFrameRateKey: @(fps), AVVideoAllowFrameReorderingKey: @YES,
                                               AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                                               AVVideoH264EntropyModeKey: AVVideoH264EntropyModeCABAC}}];
        win.expectsMediaDataInRealTime = NO;
        AVAssetWriterInputPixelBufferAdaptor *adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:win
            sourcePixelBufferAttributes:@{(id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_32BGRA), (id)kCVPixelBufferWidthKey: @(W),
                                          (id)kCVPixelBufferHeightKey: @(H), (id)kCVPixelBufferIOSurfacePropertiesKey: @{}}];
        [writer addInput:win];
        [writer startWriting];
        [writer startSessionAtSourceTime:kCMTimeZero];

        // 最初の動画の、はじめの fade コマ。最初には使わず（1 コマ目は fade コマ目から）、最後の動画から戻るときに重ねる
        NSMutableArray<CIImage *> *head = [NSMutableArray array];
        for (int h = 0; h < fade; h++) [head addObject:[clips[0] next]];

        int written = 0;
        for (int k = 0; k < n; k++) {
            for (int j = 0; j < slot; j++) {
                @autoreleasepool {
                    CIImage *frame = [clips[k] next];
                    int h = j - (slot - fade);
                    if (h >= 0) {
                        // 次の動画（最後の動画なら最初の動画）へ、なめらかに切り替える（線形の重ね合わせ）
                        CIImage *to = k + 1 < n ? [clips[k + 1] next] : head[h];
                        double a = (h + 1.0) / (fade + 1.0);
                        a = a * a * (3 - 2 * a);
                        frame = [[frame imageByApplyingFilter:@"CIDissolveTransition" withInputParameters:@{
                            kCIInputTargetImageKey: to, kCIInputTimeKey: @(a)}] imageByCroppingToRect:CGRectMake(0, 0, W, H)];
                    }
                    while (!win.readyForMoreMediaData) usleep(2000);
                    CVPixelBufferRef out = NULL;
                    CVPixelBufferPoolCreatePixelBuffer(NULL, adaptor.pixelBufferPool, &out);
                    [ctx render:frame toCVPixelBuffer:out bounds:CGRectMake(0, 0, W, H) colorSpace:nil];
                    tag709(out);
                    if (written == 0) writeJPEG(frame, posterPath, jpegQ);
                    for (NSUInteger i = 0; i < stills.count; i++) {
                        if (stills[i].intValue != written) continue;
                        NSString *path = [NSString stringWithFormat:@"%@-%lu.%@", stillBase, (unsigned long)i + 2, stillExt];
                        writeJPEG(frame, path, jpegQ);
                        printf("%s: frame %d\n", path.UTF8String, written);
                    }
                    if (![adaptor appendPixelBuffer:out withPresentationTime:CMTimeMake(written, fps)]) {
                        fprintf(stderr, "write failed: %s\n", writer.error.description.UTF8String);
                        return 1;
                    }
                    CVPixelBufferRelease(out);
                    written++;
                }
            }
        }
        [win markAsFinished];
        dispatch_semaphore_t done = dispatch_semaphore_create(0);
        [writer finishWritingWithCompletionHandler:^{ dispatch_semaphore_signal(done); }];
        dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
        if (writer.status != AVAssetWriterStatusCompleted) { fprintf(stderr, "write failed: %s\n", writer.error.description.UTF8String); return 1; }
        NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:outURL.path error:nil];
        printf("%s: %dx%d H.264 %d frames @%dfps (%.3fs, %d clips x %d frames, fade %d), %.2f MB\n", argv[1], W, H, written, fps,
               (double)written / fps, n, slot, fade, [attrs fileSize] / 1048576.0);
    }
    return 0;
}
