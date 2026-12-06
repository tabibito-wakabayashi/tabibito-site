// 元動画のコマを読み、重複コマ（前のコマとほぼ同じ）を除き、960x540 に縮めて RGBA half float の生データで保存する。
// usage: decode540 <in.mp4> <outDir>
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreImage/CoreImage.h>

int main(int argc, char **argv) {
    @autoreleasepool {
        NSString *outDir = @(argv[2]);
        [[NSFileManager defaultManager] createDirectoryAtPath:outDir withIntermediateDirectories:YES attributes:nil error:nil];
        CIContext *ctx = [CIContext contextWithOptions:@{kCIContextWorkingColorSpace: [NSNull null], kCIContextOutputColorSpace: [NSNull null],
                                                         kCIContextWorkingFormat: @(kCIFormatRGBAh)}];
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:@(argv[1])] options:nil];
        AVAssetTrack *track = [[asset tracksWithMediaType:AVMediaTypeVideo] firstObject];
        AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:nil];
        AVAssetReaderTrackOutput *o = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:@{
            (id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_32BGRA)}];
        [reader addOutput:o];
        [reader startReading];
        NSMutableData *prevLuma = nil;
        int n = 0, kept = 0;
        NSMutableArray *dropped = [NSMutableArray array];
        size_t rowBytes = 960 * 8;
        NSMutableData *raw = [NSMutableData dataWithLength:rowBytes * 540];
        CMSampleBufferRef sb;
        while ((sb = [o copyNextSampleBuffer])) {
            @autoreleasepool {
                CVPixelBufferRef pb = CMSampleBufferGetImageBuffer(sb);
                // 重複の判定用に、明るさ（G で代用）を 1/4 に間引いて持つ
                CVPixelBufferLockBaseAddress(pb, kCVPixelBufferLock_ReadOnly);
                size_t w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb), bpr = CVPixelBufferGetBytesPerRow(pb);
                const uint8_t *base = CVPixelBufferGetBaseAddress(pb);
                NSMutableData *luma = [NSMutableData dataWithLength:(w / 4) * (h / 4)];
                uint8_t *l = luma.mutableBytes;
                for (size_t y = 0; y < h / 4; y++)
                    for (size_t x = 0; x < w / 4; x++) l[y * (w / 4) + x] = base[(y * 4) * bpr + (x * 4) * 4 + 1];
                CVPixelBufferUnlockBaseAddress(pb, kCVPixelBufferLock_ReadOnly);
                double diff = 999;
                if (prevLuma) {
                    const uint8_t *p = prevLuma.bytes;
                    double s = 0;
                    for (size_t i = 0; i < luma.length; i++) s += abs((int)l[i] - (int)p[i]);
                    diff = s / luma.length;
                }
                prevLuma = luma;
                if (diff < 0.15) {
                    [dropped addObject:[NSString stringWithFormat:@"%d(%.2f)", n, diff]];
                } else {
                    CIImage *img = [CIImage imageWithCVPixelBuffer:pb options:@{kCIImageColorSpace: [NSNull null]}];
                    CIFilter *lz = [CIFilter filterWithName:@"CILanczosScaleTransform"];
                    [lz setValue:img forKey:kCIInputImageKey];
                    [lz setValue:@(960.0 / w) forKey:kCIInputScaleKey];
                    [lz setValue:@(1.0) forKey:kCIInputAspectRatioKey];
                    CIImage *small = [lz.outputImage imageByCroppingToRect:CGRectMake(0, 0, 960, 540)];
                    [ctx render:small toBitmap:raw.mutableBytes rowBytes:rowBytes bounds:CGRectMake(0, 0, 960, 540) format:kCIFormatRGBAh colorSpace:nil];
                    [raw writeToFile:[NSString stringWithFormat:@"%@/%04d.rgha", outDir, kept] atomically:NO];
                    kept++;
                }
                CFRelease(sb);
                n++;
            }
        }
        printf("read %d frames, kept %d, dropped %lu: %s\n", n, kept, (unsigned long)dropped.count, [[dropped componentsJoinedByString:@" "] UTF8String]);
    }
}
