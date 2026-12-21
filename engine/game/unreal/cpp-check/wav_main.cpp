#include <cstdio>
#include <fstream>
#include <iterator>
#include "ue_shim.h"
#include "wav_extracted.inc"

int main(int argc, char** argv)
{
    if (argc < 2) { std::printf("usage: wav_main <file>\n"); return 2; }
    std::ifstream file(argv[1], std::ios::binary);
    std::vector<unsigned char> raw((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());
    TArray<uint8> Bytes;
    if (!raw.empty()) { Bytes.Append(raw.data(), static_cast<int32>(raw.size())); }
    int32 Channels = 0;
    int32 SampleRate = 0;
    TArray<uint8> Pcm;
    if (ParseWav(Bytes, Channels, SampleRate, Pcm))
    {
        std::printf("ok channels=%d rate=%d bytes=%d first=%d\n", Channels, SampleRate, Pcm.Num(), Pcm.Num() > 0 ? static_cast<int>(Pcm.GetData()[0]) : -1);
    }
    else
    {
        std::printf("fail\n");
    }
    return 0;
}
