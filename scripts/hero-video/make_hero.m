// 高画質化した中間ファイル（3840x2160）から、サイト用の動画（ループの継ぎ目なし・音声なし）と最初の場面の静止画を作る。
// 最初の N コマを、最後の N コマにクロスフェードで重ねてつなぐ（出力の長さ = 全体 - N コマ）。
// usage: make_hero <in.mov> <out.mp4> <poster.jpg> <outW> <outH> <cropX> <cropY> <cropW> <cropH> <N> <bitrate> <codec h264|hevc> [jpegQuality]
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreImage/CoreImage.h>
#import <ImageIO/ImageIO.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <VideoToolbox/VideoToolbox.h>

static void tag709(CVPixelBufferRef pb) {
    CVBufferSetAttachment(pb, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
}

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc < 13) { fprintf(stderr, "usage: make_hero in.mov out.mp4 poster.jpg outW outH cropX cropY cropW cropH N bitrate codec [jpegQ]\n"); return 1; }
        NSURL *inURL = [NSURL fileURLWithPath:@(argv[1])], *outURL = [NSURL fileURLWithPath:@(argv[2])];
        NSString *posterPath = @(argv[3]);
        int W = atoi(argv[4]), H = atoi(argv[5]);
        CGRect crop = CGRectMake(atof(argv[6]), atof(argv[7]), atof(argv[8]), atof(argv[9]));   // 左上原点の座標
        int N = atoi(argv[10]), bitrate = atoi(argv[11]);
        BOOL hevc = strcmp(argv[12], "hevc") == 0;
        double jpegQ = argc > 13 ? atof(argv[13]) : 0.8;

        CIContext *ctx = [CIContext contextWithOptions:@{kCIContextWorkingColorSpace: [NSNull null], kCIContextOutputColorSpace: [NSNull null],
                                                         kCIContextWorkingFormat: @(kCIFormatRGBAh)}];
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:inURL options:nil];
        AVAssetTrack *track = [[asset tracksWithMediaType:AVMediaTypeVideo] firstObject];
        int fps = (int)lroundf(track.nominalFrameRate);
        double srcH = track.naturalSize.height;

        // 1 コマを、切り抜いて出力の大きさにした CIImage にする（データは自前のバッファに描いて持つ）
        CIImage *(^prepare)(CVPixelBufferRef) = ^CIImage *(CVPixelBufferRef pb) {
            CIImage *img = [CIImage imageWithCVPixelBuffer:pb options:@{kCIImageColorSpace: [NSNull null]}];
            // Core Image は左下原点なので、上からの y を下からに直す
            CGRect r = CGRectMake(crop.origin.x, srcH - crop.origin.y - crop.size.height, crop.size.width, crop.size.height);
            img = [[img imageByCroppingToRect:r] imageByApplyingTransform:CGAffineTransformMakeTranslation(-r.origin.x, -r.origin.y)];
            CIFilter *lz = [CIFilter filterWithName:@"CILanczosScaleTransform"];
            [lz setValue:img forKey:kCIInputImageKey];
            [lz setValue:@(H / r.size.height) forKey:kCIInputScaleKey];
            [lz setValue:@((W / r.size.width) / (H / r.size.height)) forKey:kCIInputAspectRatioKey];
            CIImage *scaled = [lz.outputImage imageByCroppingToRect:CGRectMake(0, 0, W, H)];
            CVPixelBufferRef own = NULL;
            CVPixelBufferCreate(NULL, W, H, kCVPixelFormatType_64RGBAHalf, (__bridge CFDictionaryRef)@{(id)kCVPixelBufferIOSurfacePropertiesKey: @{}}, &own);
            [ctx render:scaled toCVPixelBuffer:own bounds:CGRectMake(0, 0, W, H) colorSpace:nil];
            CIImage *res = [CIImage imageWithCVPixelBuffer:own options:@{kCIImageColorSpace: [NSNull null]}];
            CVPixelBufferRelease(own);
            return res;
        };

        AVAssetReader *(^openReader)(AVAssetReaderTrackOutput **) = ^AVAssetReader *(AVAssetReaderTrackOutput **out) {
            AVAssetReader *r = [AVAssetReader assetReaderWithAsset:asset error:nil];
            AVAssetReaderTrackOutput *o = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:@{
                (id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_64RGBAHalf)}];
            o.alwaysCopiesSampleData = NO;
            [r addOutput:o];
            [r startReading];
            *out = o;
            return r;
        };

        // 1 回目: 最初の N コマと、全体のコマ数
        NSMutableArray<CIImage *> *head = [NSMutableArray array];
        AVAssetReaderTrackOutput *o = nil;
        AVAssetReader *reader = openReader(&o);
        int total = 0;
        CMSampleBufferRef sb;
        while ((sb = [o copyNextSampleBuffer])) {
            if (total < N) [head addObject:prepare(CMSampleBufferGetImageBuffer(sb))];
            CFRelease(sb);
            total++;
        }
        [reader cancelReading];

        [[NSFileManager defaultManager] removeItemAtURL:outURL error:nil];
        AVAssetWriter *writer = [AVAssetWriter assetWriterWithURL:outURL fileType:AVFileTypeMPEG4 error:nil];
        writer.shouldOptimizeForNetworkUse = YES;
        NSMutableDictionary *comp = [@{AVVideoAverageBitRateKey: @(bitrate), AVVideoMaxKeyFrameIntervalKey: @(fps * 2),
                                       AVVideoExpectedSourceFrameRateKey: @(fps), AVVideoAllowFrameReorderingKey: @YES} mutableCopy];
        if (hevc) comp[AVVideoProfileLevelKey] = (__bridge NSString *)kVTProfileLevel_HEVC_Main_AutoLevel;
        else { comp[AVVideoProfileLevelKey] = AVVideoProfileLevelH264HighAutoLevel; comp[AVVideoH264EntropyModeKey] = AVVideoH264EntropyModeCABAC; }
        AVAssetWriterInput *win = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:@{
            AVVideoCodecKey: hevc ? AVVideoCodecTypeHEVC : AVVideoCodecTypeH264, AVVideoWidthKey: @(W), AVVideoHeightKey: @(H),
            AVVideoColorPropertiesKey: @{AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                                         AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                                         AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2},
            AVVideoCompressionPropertiesKey: comp}];
        win.expectsMediaDataInRealTime = NO;
        AVAssetWriterInputPixelBufferAdaptor *adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:win
            sourcePixelBufferAttributes:@{(id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_32BGRA), (id)kCVPixelBufferWidthKey: @(W),
                                          (id)kCVPixelBufferHeightKey: @(H), (id)kCVPixelBufferIOSurfacePropertiesKey: @{}}];
        [writer addInput:win];
        [writer startWriting];
        [writer startSessionAtSourceTime:kCMTimeZero];

        // 2 回目: N コマ目から書き出し、最後の N コマには最初のコマを重ねていく
        reader = openReader(&o);
        int idx = 0, written = 0;
        while ((sb = [o copyNextSampleBuffer])) {
            @autoreleasepool {
                if (idx >= N) {
                    CIImage *frame = prepare(CMSampleBufferGetImageBuffer(sb));
                    int h = idx - (total - N);
                    if (h >= 0) {
                        double a = MIN(MAX((h + 1.0) / N, 0), 1);
                        a = a * a * (3 - 2 * a);
                        // 終わりのコマ（frame）から最初のコマ（head[h]）へ、なめらかに切り替える（線形の重ね合わせ）
                        frame = [frame imageByApplyingFilter:@"CIDissolveTransition" withInputParameters:@{
                            kCIInputTargetImageKey: head[h], kCIInputTimeKey: @(a)}];
                        frame = [frame imageByCroppingToRect:CGRectMake(0, 0, W, H)];
                    }
                    while (!win.readyForMoreMediaData) usleep(2000);
                    CVPixelBufferRef out = NULL;
                    CVPixelBufferPoolCreatePixelBuffer(NULL, adaptor.pixelBufferPool, &out);
                    [ctx render:frame toCVPixelBuffer:out bounds:CGRectMake(0, 0, W, H) colorSpace:nil];
                    tag709(out);
                    if (written == 0) {
                        CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
                        CGImageRef cg = [ctx createCGImage:frame fromRect:CGRectMake(0, 0, W, H) format:kCIFormatRGBA8 colorSpace:srgb];
                        CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:posterPath], (__bridge CFStringRef)UTTypeJPEG.identifier, 1, NULL);
                        CGImageDestinationAddImage(d, cg, (__bridge CFDictionaryRef)@{(id)kCGImageDestinationLossyCompressionQuality: @(jpegQ)});
                        CGImageDestinationFinalize(d);
                        CFRelease(d); CGImageRelease(cg); CGColorSpaceRelease(srgb);
                    }
                    [adaptor appendPixelBuffer:out withPresentationTime:CMTimeMake(written, fps)];
                    CVPixelBufferRelease(out);
                    written++;
                }
                CFRelease(sb);
                idx++;
            }
        }
        [win markAsFinished];
        dispatch_semaphore_t done = dispatch_semaphore_create(0);
        [writer finishWritingWithCompletionHandler:^{ dispatch_semaphore_signal(done); }];
        dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
        if (writer.status != AVAssetWriterStatusCompleted) { fprintf(stderr, "write failed: %s\n", writer.error.description.UTF8String); return 1; }
        NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:outURL.path error:nil];
        printf("%s: %dx%d %s %d frames @%dfps (%.3fs), %.2f MB\n", argv[2], W, H, hevc ? "HEVC" : "H.264", written, fps, (double)written / fps,
               [attrs fileSize] / 1048576.0);
    }
    return 0;
}
