// 960x540 の生データ（RGBA half float）を順に超解像で 4 倍（3840x2160）にし、ProRes 4444 の中間ファイルに書く（24 fps）。
// usage: sr540 <inDir> <out.mov> <fps> [maxFrames]
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreVideo/CoreVideo.h>

@interface NSObject (SR)
- (instancetype)initWithFrameWidth:(NSInteger)w frameHeight:(NSInteger)h scaleFactor:(NSInteger)s inputType:(NSInteger)t usePrecomputedFlow:(BOOL)f qualityPrioritization:(NSInteger)q revision:(NSInteger)r;
- (NSDictionary *)sourcePixelBufferAttributes;
- (NSDictionary *)destinationPixelBufferAttributes;
- (BOOL)startSessionWithConfiguration:(id)cfg error:(NSError **)err;
- (BOOL)processWithParameters:(id)params error:(NSError **)err;
- (void)endSession;
- (instancetype)initWithBuffer:(CVPixelBufferRef)buf presentationTimeStamp:(CMTime)pts;
- (instancetype)initWithSourceFrame:(id)src previousFrame:(id)prev previousOutputFrame:(id)prevOut opticalFlow:(id)flow submissionMode:(NSInteger)mode destinationFrame:(id)dst;
@end

static NSDictionary *fixAttrs(NSDictionary *attrs) {
    NSMutableDictionary *a = [attrs mutableCopy];
    id fmt = a[(id)kCVPixelBufferPixelFormatTypeKey];
    if ([fmt isKindOfClass:[NSArray class]]) a[(id)kCVPixelBufferPixelFormatTypeKey] = [fmt firstObject];
    return a;
}
static CVPixelBufferRef makeBuffer(NSDictionary *a) {
    CVPixelBufferRef pb = NULL;
    CVReturn r = CVPixelBufferCreate(NULL, [a[(id)kCVPixelBufferWidthKey] intValue], [a[(id)kCVPixelBufferHeightKey] intValue],
                                     [a[(id)kCVPixelBufferPixelFormatTypeKey] unsignedIntValue], (__bridge CFDictionaryRef)a, &pb);
    if (r != kCVReturnSuccess) { fprintf(stderr, "CVPixelBufferCreate failed %d\n", r); exit(1); }
    return pb;
}
static void tag709(CVPixelBufferRef pb) {
    CVBufferSetAttachment(pb, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
    CVBufferSetAttachment(pb, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
}

int main(int argc, char **argv) {
    @autoreleasepool {
        NSString *inDir = @(argv[1]);
        NSURL *outURL = [NSURL fileURLWithPath:@(argv[2])];
        int fps = atoi(argv[3]);
        int maxFrames = argc > 4 ? atoi(argv[4]) : INT_MAX;
        NSArray *files = [[[[NSFileManager defaultManager] contentsOfDirectoryAtPath:inDir error:nil]
                           filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"self ENDSWITH '.rgha'"]] sortedArrayUsingSelector:@selector(compare:)];

        Class C = NSClassFromString(@"VTSuperResolutionScalerConfiguration");
        // 超解像は macOS 26 以降の VideoToolbox（VTSuperResolutionScaler）。倍率は 4 倍のみ。
        // inputType 2 は 1 コマずつ処理するモード（この Mac ではモデルが用意済み。1 は別のモデルのダウンロードが必要）。
        // 重複コマを除いてあるので、1 コマずつでも隣のコマとの見え方の差（ちらつき）は元動画と同じ程度に収まる。
        id cfg = [[C alloc] initWithFrameWidth:960 frameHeight:540 scaleFactor:4 inputType:2 usePrecomputedFlow:NO qualityPrioritization:1 revision:1];
        NSDictionary *srcAttrs = fixAttrs([cfg sourcePixelBufferAttributes]), *dstAttrs = fixAttrs([cfg destinationPixelBufferAttributes]);
        id proc = [[NSClassFromString(@"VTFrameProcessor") alloc] init];
        NSError *err = nil;
        if (![proc startSessionWithConfiguration:cfg error:&err]) { fprintf(stderr, "start failed: %s\n", err.description.UTF8String); return 1; }

        [[NSFileManager defaultManager] removeItemAtURL:outURL error:nil];
        AVAssetWriter *writer = [AVAssetWriter assetWriterWithURL:outURL fileType:AVFileTypeQuickTimeMovie error:nil];
        AVAssetWriterInput *win = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:@{
            AVVideoCodecKey: AVVideoCodecTypeAppleProRes4444, AVVideoWidthKey: @3840, AVVideoHeightKey: @2160,
            AVVideoColorPropertiesKey: @{AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                                         AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                                         AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2}}];
        win.expectsMediaDataInRealTime = NO;
        AVAssetWriterInputPixelBufferAdaptor *adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:win sourcePixelBufferAttributes:nil];
        [writer addInput:win];
        if (![writer startWriting]) { fprintf(stderr, "startWriting failed: %s\n", writer.error.description.UTF8String); return 1; }
        [writer startSessionAtSourceTime:kCMTimeZero];

        NSDate *t0 = [NSDate date];
        int n = 0;
        for (NSString *name in files) {
            if (n >= maxFrames) break;
            @autoreleasepool {
                NSData *raw = [NSData dataWithContentsOfFile:[inDir stringByAppendingPathComponent:name]];
                CVPixelBufferRef srcBuf = makeBuffer(srcAttrs), dstBuf = makeBuffer(dstAttrs);
                CVPixelBufferLockBaseAddress(srcBuf, 0);
                uint8_t *dst = CVPixelBufferGetBaseAddress(srcBuf);
                size_t bpr = CVPixelBufferGetBytesPerRow(srcBuf);
                for (int y = 0; y < 540; y++) memcpy(dst + y * bpr, (const uint8_t *)raw.bytes + y * 960 * 8, 960 * 8);
                CVPixelBufferUnlockBaseAddress(srcBuf, 0);
                CMTime pts = CMTimeMake(n, fps);
                id src = [[NSClassFromString(@"VTFrameProcessorFrame") alloc] initWithBuffer:srcBuf presentationTimeStamp:pts];
                id dstF = [[NSClassFromString(@"VTFrameProcessorFrame") alloc] initWithBuffer:dstBuf presentationTimeStamp:pts];
                id params = [[NSClassFromString(@"VTSuperResolutionScalerParameters") alloc] initWithSourceFrame:src previousFrame:nil previousOutputFrame:nil opticalFlow:nil submissionMode:1 destinationFrame:dstF];
                if (![proc processWithParameters:params error:&err]) { fprintf(stderr, "frame %d failed: %s\n", n, err.description.UTF8String); return 1; }
                tag709(dstBuf);
                while (!win.readyForMoreMediaData) usleep(2000);
                if (![adaptor appendPixelBuffer:dstBuf withPresentationTime:pts]) {
                    fprintf(stderr, "append failed at %d: %s\n", n, writer.error.description.UTF8String);
                    return 1;
                }
                CVPixelBufferRelease(srcBuf); CVPixelBufferRelease(dstBuf);
                n++;
                if (n % 40 == 0) fprintf(stderr, "frame %d (%.1fs)\n", n, -[t0 timeIntervalSinceNow]);
            }
        }
        [proc endSession];
        [win markAsFinished];
        dispatch_semaphore_t done = dispatch_semaphore_create(0);
        [writer finishWritingWithCompletionHandler:^{ dispatch_semaphore_signal(done); }];
        dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
        if (writer.status != AVAssetWriterStatusCompleted) { fprintf(stderr, "write failed: %s\n", writer.error.description.UTF8String); return 1; }
        printf("wrote %d frames at %d fps in %.1fs -> %s\n", n, fps, -[t0 timeIntervalSinceNow], argv[2]);
    }
    return 0;
}
