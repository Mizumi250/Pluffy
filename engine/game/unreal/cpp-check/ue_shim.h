// Minimal stand-ins for the few Unreal types the .wav parser uses, so the real generated function can be compiled
// and run outside Unreal. Only what ParseWav needs is here.
#pragma once
#include <cstdint>
#include <cstring>
#include <algorithm>
#include <vector>

typedef uint8_t uint8;
typedef uint16_t uint16;
typedef uint32_t uint32;
typedef int32_t int32;
typedef int64_t int64;

template <typename T>
class TArray
{
public:
    int32 Num() const { return static_cast<int32>(Items.size()); }
    T* GetData() { return Items.data(); }
    const T* GetData() const { return Items.data(); }
    void Append(const T* Data, int32 Count) { Items.insert(Items.end(), Data, Data + Count); }
    void Add(const T& Item) { Items.push_back(Item); }
private:
    std::vector<T> Items;
};

struct FMemory
{
    static void* Memcpy(void* Dest, const void* Src, size_t Count) { return std::memcpy(Dest, Src, Count); }
    static int Memcmp(const void* A, const void* B, size_t Count) { return std::memcmp(A, B, Count); }
};

struct FMath
{
    template <typename T>
    static T Min(T A, T B) { return A < B ? A : B; }
};
