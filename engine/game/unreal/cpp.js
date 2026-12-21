// ============================================================
// PLUFF UNREAL C++ RUNTIME v1.0
//
// Source templates for the generated Unreal project. Unreal levels (.umap) and
// Blueprints are binary, so Pluff does not generate them. Instead the project
// ships a small C++ runtime that reads Content/PluffScenes/<scene>.json when the
// game starts and spawns everything (meshes, lights, camera, player, fog) into
// the engine's built-in empty map. The generator does all unit/axis conversion;
// this code only reads finished Unreal-space numbers (centimeters, quaternions).
//
// Every template takes the module name; "<MODULE>_API" is the export macro that
// Unreal Header Tool expects for a module with that name.
// ============================================================

import { eventConstantName } from '../common/events-schema.js'

const apiMacro = moduleName => `${moduleName.toUpperCase()}_API`

export function targetCs(moduleName) {
  return `using UnrealBuildTool;
using System.Collections.Generic;

public class ${moduleName}Target : TargetRules
{
    public ${moduleName}Target(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("${moduleName}");
    }
}
`
}

export function editorTargetCs(moduleName) {
  return `using UnrealBuildTool;
using System.Collections.Generic;

public class ${moduleName}EditorTarget : TargetRules
{
    public ${moduleName}EditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("${moduleName}");
    }
}
`
}

export function buildCs(moduleName) {
  return `using UnrealBuildTool;

public class ${moduleName} : ModuleRules
{
    public ${moduleName}(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

        PublicDependencyModuleNames.AddRange(new string[]
        {
            "Core",
            "CoreUObject",
            "Engine",
            "InputCore",
            "Json",
            "ImageWrapper"
        });
    }
}
`
}

export function moduleHeader(moduleName) {
  return `#pragma once

#include "CoreMinimal.h"
`
}

export function moduleSource(moduleName) {
  return `#include "${moduleName}.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, ${moduleName}, "${moduleName}");
`
}

// Typed names for the events a Tatemono declared, so code can write PluffEvents::EnemyDied.
function eventConstantsCpp(events) {
  if (events.length === 0) return ''
  const lines = events.map(event => `${event.description ? `    // ${event.description.replace(/\s+/g, ' ')}\n` : ''}    static const FName ${eventConstantName(event.name, 'pascal')}(TEXT("${event.name}"));`)
  return `namespace PluffEvents\n{\n${lines.join('\n')}\n}\n\n`
}

export function componentsHeader(moduleName, events = []) {
  const api = apiMacro(moduleName)
  return `#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Dom/JsonObject.h"
#include "Sound/SoundWaveProcedural.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "PluffComponents.generated.h"

class AActor;
class UTexture2D;

${eventConstantsCpp(events)}
// A sound made from a declared .wav file. It plays once, or repeats forever when looping is on.
UCLASS()
class ${api} UPluffProceduralSound : public USoundWaveProcedural
{
    GENERATED_BODY()

public:
    void Prepare(const TArray<uint8>& InPcm, bool bInLoop)
    {
        Pcm = InPcm;
        if (bInLoop)
        {
            OnSoundWaveProceduralUnderflow.BindUObject(this, &UPluffProceduralSound::Refill);
        }
        QueueAudio(Pcm.GetData(), Pcm.Num());
    }

private:
    void Refill(USoundWaveProcedural* Wave, int32 SamplesRequired)
    {
        QueueAudio(Pcm.GetData(), Pcm.Num());
    }

    TArray<uint8> Pcm;
};

// Game-wide events. Components and the Tatemono's own code emit and listen by name; names that were never
// declared in the events block work too. Use AddUObject or AddLambda on Event(Name) to listen.
DECLARE_MULTICAST_DELEGATE_OneParam(FPluffEventDelegate, const TSharedPtr<FJsonObject>&);

UCLASS()
class ${api} UPluffGameSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    // The subsystem of the running game, or nullptr when there is no world.
    static UPluffGameSubsystem* Get(const UObject* WorldContext);

    FPluffEventDelegate& Event(FName Name) { return Events.FindOrAdd(Name); }
    void Emit(FName Name, const TSharedPtr<FJsonObject>& Data = nullptr);
    void ClearAll() { Events.Empty(); }

    // Files the Tatemono declared in its assets block. A name that was not declared gives an empty path or null.
    FString AssetPath(const FString& Name);
    // Decodes a declared image (png, jpg or bmp). The texture is kept, so asking again is cheap.
    UTexture2D* LoadTexture(const FString& Name);
    // Makes a sound from a declared 16 bit PCM .wav file. Every call makes a new sound, because it plays once
    // (or repeats forever when bLoop is true).
    USoundWaveProcedural* CreateSound(const FString& Name, bool bLoop = false);

private:
    void LoadManifest();

    TMap<FName, FPluffEventDelegate> Events;

    UPROPERTY()
    TMap<FString, TObjectPtr<UTexture2D>> TextureCache;

    TMap<FString, FString> AssetFiles;
    bool bManifestLoaded = false;
};

// Typed access to the values a Tatemono gave one of its own components.
struct FPluffConfig
{
    TSharedPtr<FJsonObject> Values;
    const TMap<FString, TWeakObjectPtr<AActor>>* Actors = nullptr;
    UPluffGameSubsystem* Game = nullptr;

    bool Has(const FString& Name) const;
    double GetNumber(const FString& Name, double Fallback = 0.0) const;
    int32 GetInt(const FString& Name, int32 Fallback = 0) const;
    bool GetBool(const FString& Name, bool Fallback = false) const;
    FString GetString(const FString& Name, const FString& Fallback = FString()) const;
    FLinearColor GetColor(const FString& Name, const FLinearColor& Fallback) const;
    FVector2D GetVector2(const FString& Name, const FVector2D& Fallback) const;
    FVector GetVector3(const FString& Name, const FVector& Fallback) const;
    TArray<TSharedPtr<FJsonValue>> GetList(const FString& Name) const;
    AActor* GetNode(const FString& Name) const;
    TArray<AActor*> GetNodes(const FString& Name) const;
    TSharedPtr<FJsonValue> GetRaw(const FString& Name) const;
    TArray<FString> Keys() const;

    // Assets named by a field of type asset: the file path, the decoded image, or a sound made from the .wav file.
    FString GetAssetPath(const FString& Name) const;
    UTexture2D* GetTexture(const FString& Name) const;
    USoundWaveProcedural* GetSound(const FString& Name, bool bLoop = false) const;
};

// Base class for a Tatemono's own component. Derive from it and override PluffConfigure to read the values
// that were set in the scene. It is called once, after the whole scene is built and before the component starts.
UCLASS(Abstract)
class ${api} UPluffComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    virtual void PluffConfigure(const FPluffConfig& Config) {}
};

// Spins its owner around a local axis (the "rotate" component).
UCLASS()
class ${api} UPluffRotateComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPluffRotateComponent();

    virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

    // Rotation axis in Unreal space. Normalized every tick.
    FVector Axis = FVector(0.0, 0.0, 1.0);
    float DegreesPerSecond = 45.0f;
};

// Smoothly follows a target actor and looks at it (the "camera_follow" component).
UCLASS()
class ${api} UPluffCameraFollowComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPluffCameraFollowComponent();

    virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

    TWeakObjectPtr<AActor> Target;
    // World-space offset from the target, in centimeters.
    FVector Offset = FVector::ZeroVector;
    float SmoothSpeed = 8.0f;

    // Mouse-wheel zoom distance limits in centimeters (zoom is off when ZoomStepCm is 0).
    float ZoomMinCm = 0.0f;
    float ZoomMaxCm = 0.0f;
    float ZoomStepCm = 0.0f;

    // Right-drag orbit (off when OrbitSensitivity is 0). Pitch is measured from straight up, in radians.
    float OrbitSensitivity = 0.0f;
    float OrbitMinPitch = 0.4f;
    float OrbitMaxPitch = 1.45f;

private:
    float CurrentDistanceCm = 0.0f;
    float OrbitYaw = 0.0f;
    float OrbitPitch = 0.0f;
    bool bOrbitReady = false;
};
`
}

export function componentsSource(moduleName) {
  return `#include "PluffComponents.h"

#include "Engine/GameInstance.h"
#include "Engine/Texture2D.h"
#include "Engine/World.h"
#include "IImageWrapper.h"
#include "IImageWrapperModule.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Modules/ModuleManager.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "GameFramework/Actor.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Kismet/KismetMathLibrary.h"

namespace
{
    bool ReadLittle16(const TArray<uint8>& Bytes, int32 Offset, uint16& Out)
    {
        if (Offset < 0 || Offset + 2 > Bytes.Num()) { return false; }
        FMemory::Memcpy(&Out, Bytes.GetData() + Offset, 2);
        return true;
    }

    bool ReadLittle32(const TArray<uint8>& Bytes, int32 Offset, uint32& Out)
    {
        if (Offset < 0 || Offset + 4 > Bytes.Num()) { return false; }
        FMemory::Memcpy(&Out, Bytes.GetData() + Offset, 4);
        return true;
    }

    // Reads the format and the sample data of a 16 bit PCM .wav file with one or two channels.
    bool ParseWav(const TArray<uint8>& Bytes, int32& Channels, int32& SampleRate, TArray<uint8>& Pcm)
    {
        if (Bytes.Num() < 12 || FMemory::Memcmp(Bytes.GetData(), "RIFF", 4) != 0 || FMemory::Memcmp(Bytes.GetData() + 8, "WAVE", 4) != 0)
        {
            return false;
        }
        int64 Offset = 12;
        bool bHasFormat = false;
        while (Offset + 8 <= Bytes.Num())
        {
            uint32 ChunkSize = 0;
            ReadLittle32(Bytes, static_cast<int32>(Offset) + 4, ChunkSize);
            const int64 Body = Offset + 8;
            if (FMemory::Memcmp(Bytes.GetData() + Offset, "fmt ", 4) == 0)
            {
                uint16 Format = 0;
                uint16 ChannelCount = 0;
                uint16 Bits = 0;
                uint32 Rate = 0;
                const int32 Start = static_cast<int32>(Body);
                if (!ReadLittle16(Bytes, Start, Format) || !ReadLittle16(Bytes, Start + 2, ChannelCount) || !ReadLittle32(Bytes, Start + 4, Rate) || !ReadLittle16(Bytes, Start + 14, Bits))
                {
                    return false;
                }
                if (Format != 1 || Bits != 16 || ChannelCount < 1 || ChannelCount > 2)
                {
                    return false;
                }
                Channels = ChannelCount;
                SampleRate = static_cast<int32>(Rate);
                bHasFormat = true;
            }
            else if (FMemory::Memcmp(Bytes.GetData() + Offset, "data", 4) == 0)
            {
                if (!bHasFormat) { return false; }
                const int64 Available = FMath::Min<int64>(ChunkSize, Bytes.Num() - Body);
                if (Available <= 0) { return false; }
                Pcm.Append(Bytes.GetData() + Body, static_cast<int32>(Available));
                return true;
            }
            // Chunks are padded to an even size. A chunk that runs past the end of the file ends the search.
            const int64 Next = Body + static_cast<int64>(ChunkSize) + (ChunkSize & 1);
            if (Next > Bytes.Num()) { return false; }
            Offset = Next;
        }
        return false;
    }
}

void UPluffGameSubsystem::LoadManifest()
{
    if (bManifestLoaded)
    {
        return;
    }
    bManifestLoaded = true;
    const FString Directory = FPaths::Combine(FPaths::ProjectContentDir(), TEXT("PluffAssets"));
    FString Text;
    if (!FFileHelper::LoadFileToString(Text, *FPaths::Combine(Directory, TEXT("manifest.json"))))
    {
        return;
    }
    TSharedPtr<FJsonObject> Root;
    if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Root) || !Root.IsValid())
    {
        return;
    }
    for (const TPair<FString, TSharedPtr<FJsonValue>>& Entry : Root->Values)
    {
        const TSharedPtr<FJsonObject>* Item = nullptr;
        FString File;
        if (Entry.Value.IsValid() && Entry.Value->TryGetObject(Item) && Item && (*Item)->TryGetStringField(TEXT("file"), File))
        {
            AssetFiles.Add(Entry.Key, FPaths::Combine(Directory, File));
        }
    }
}

FString UPluffGameSubsystem::AssetPath(const FString& Name)
{
    LoadManifest();
    const FString* Path = AssetFiles.Find(Name);
    return Path ? *Path : FString();
}

UTexture2D* UPluffGameSubsystem::LoadTexture(const FString& Name)
{
    if (const TObjectPtr<UTexture2D>* Cached = TextureCache.Find(Name))
    {
        return Cached->Get();
    }
    const FString Path = AssetPath(Name);
    TArray<uint8> Bytes;
    if (Path.IsEmpty() || !FFileHelper::LoadFileToArray(Bytes, *Path))
    {
        UE_LOG(LogTemp, Warning, TEXT("Pluff asset %s is not declared or its file cannot be read."), *Name);
        return nullptr;
    }
    IImageWrapperModule& ImageModule = FModuleManager::LoadModuleChecked<IImageWrapperModule>(TEXT("ImageWrapper"));
    const EImageFormat Format = ImageModule.DetectImageFormat(Bytes.GetData(), Bytes.Num());
    const TSharedPtr<IImageWrapper> Wrapper = ImageModule.CreateImageWrapper(Format);
    TArray64<uint8> Raw;
    if (!Wrapper.IsValid() || !Wrapper->SetCompressed(Bytes.GetData(), Bytes.Num()) || !Wrapper->GetRaw(ERGBFormat::BGRA, 8, Raw))
    {
        UE_LOG(LogTemp, Warning, TEXT("Pluff asset %s could not be decoded as an image."), *Name);
        return nullptr;
    }
    UTexture2D* Texture = UTexture2D::CreateTransient(Wrapper->GetWidth(), Wrapper->GetHeight(), PF_B8G8R8A8);
    if (!Texture)
    {
        return nullptr;
    }
    FTexture2DMipMap& Mip = Texture->GetPlatformData()->Mips[0];
    void* Pixels = Mip.BulkData.Lock(LOCK_READ_WRITE);
    FMemory::Memcpy(Pixels, Raw.GetData(), Raw.Num());
    Mip.BulkData.Unlock();
    Texture->UpdateResource();
    TextureCache.Add(Name, Texture);
    return Texture;
}

USoundWaveProcedural* UPluffGameSubsystem::CreateSound(const FString& Name, bool bLoop)
{
    const FString Path = AssetPath(Name);
    TArray<uint8> Bytes;
    int32 Channels = 0;
    int32 SampleRate = 0;
    TArray<uint8> Pcm;
    if (Path.IsEmpty() || !FFileHelper::LoadFileToArray(Bytes, *Path) || !ParseWav(Bytes, Channels, SampleRate, Pcm))
    {
        UE_LOG(LogTemp, Warning, TEXT("Pluff asset %s is not declared, or is not a 16 bit PCM .wav file."), *Name);
        return nullptr;
    }
    UPluffProceduralSound* Wave = NewObject<UPluffProceduralSound>(this);
    Wave->SetSampleRate(SampleRate);
    Wave->NumChannels = Channels;
    Wave->SoundGroup = SOUNDGROUP_Default;
    Wave->bLooping = bLoop;
    Wave->Prepare(Pcm, bLoop);
    return Wave;
}

FString FPluffConfig::GetAssetPath(const FString& Name) const
{
    FString Asset;
    if (Game && Values.IsValid() && Values->TryGetStringField(Name, Asset))
    {
        return Game->AssetPath(Asset);
    }
    return FString();
}

UTexture2D* FPluffConfig::GetTexture(const FString& Name) const
{
    FString Asset;
    if (Game && Values.IsValid() && Values->TryGetStringField(Name, Asset))
    {
        return Game->LoadTexture(Asset);
    }
    return nullptr;
}

USoundWaveProcedural* FPluffConfig::GetSound(const FString& Name, bool bLoop) const
{
    FString Asset;
    if (Game && Values.IsValid() && Values->TryGetStringField(Name, Asset))
    {
        return Game->CreateSound(Asset, bLoop);
    }
    return nullptr;
}

UPluffGameSubsystem* UPluffGameSubsystem::Get(const UObject* WorldContext)
{
    const UWorld* World = WorldContext ? WorldContext->GetWorld() : nullptr;
    UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
    return GameInstance ? GameInstance->GetSubsystem<UPluffGameSubsystem>() : nullptr;
}

void UPluffGameSubsystem::Emit(FName Name, const TSharedPtr<FJsonObject>& Data)
{
    if (const FPluffEventDelegate* Delegate = Events.Find(Name))
    {
        // Listeners may add or remove themselves while the event is being sent, so send to a copy.
        const FPluffEventDelegate Copy = *Delegate;
        Copy.Broadcast(Data.IsValid() ? Data : MakeShared<FJsonObject>());
    }
}

bool FPluffConfig::Has(const FString& Name) const
{
    return Values.IsValid() && Values->HasField(Name);
}

double FPluffConfig::GetNumber(const FString& Name, double Fallback) const
{
    double Out = Fallback;
    if (Values.IsValid())
    {
        Values->TryGetNumberField(Name, Out);
    }
    return Out;
}

int32 FPluffConfig::GetInt(const FString& Name, int32 Fallback) const
{
    int32 Out = Fallback;
    if (Values.IsValid())
    {
        Values->TryGetNumberField(Name, Out);
    }
    return Out;
}

bool FPluffConfig::GetBool(const FString& Name, bool Fallback) const
{
    bool Out = Fallback;
    if (Values.IsValid())
    {
        Values->TryGetBoolField(Name, Out);
    }
    return Out;
}

FString FPluffConfig::GetString(const FString& Name, const FString& Fallback) const
{
    FString Out = Fallback;
    if (Values.IsValid())
    {
        Values->TryGetStringField(Name, Out);
    }
    return Out;
}

FLinearColor FPluffConfig::GetColor(const FString& Name, const FLinearColor& Fallback) const
{
    FString Hex;
    if (Values.IsValid() && Values->TryGetStringField(Name, Hex))
    {
        return FLinearColor::FromSRGBColor(FColor::FromHex(Hex));
    }
    return Fallback;
}

FVector2D FPluffConfig::GetVector2(const FString& Name, const FVector2D& Fallback) const
{
    const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
    if (Values.IsValid() && Values->TryGetArrayField(Name, List) && List && List->Num() == 2)
    {
        return FVector2D((*List)[0]->AsNumber(), (*List)[1]->AsNumber());
    }
    return Fallback;
}

FVector FPluffConfig::GetVector3(const FString& Name, const FVector& Fallback) const
{
    const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
    if (Values.IsValid() && Values->TryGetArrayField(Name, List) && List && List->Num() == 3)
    {
        return FVector((*List)[0]->AsNumber(), (*List)[1]->AsNumber(), (*List)[2]->AsNumber());
    }
    return Fallback;
}

TArray<TSharedPtr<FJsonValue>> FPluffConfig::GetList(const FString& Name) const
{
    const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
    if (Values.IsValid() && Values->TryGetArrayField(Name, List) && List)
    {
        return *List;
    }
    return TArray<TSharedPtr<FJsonValue>>();
}

AActor* FPluffConfig::GetNode(const FString& Name) const
{
    FString Target;
    if (Actors && Values.IsValid() && Values->TryGetStringField(Name, Target))
    {
        if (const TWeakObjectPtr<AActor>* Found = Actors->Find(Target))
        {
            return Found->Get();
        }
    }
    return nullptr;
}

TArray<AActor*> FPluffConfig::GetNodes(const FString& Name) const
{
    TArray<AActor*> Result;
    for (const TSharedPtr<FJsonValue>& Item : GetList(Name))
    {
        FString Target;
        if (Actors && Item.IsValid() && Item->TryGetString(Target))
        {
            if (const TWeakObjectPtr<AActor>* Found = Actors->Find(Target))
            {
                Result.Add(Found->Get());
            }
        }
    }
    return Result;
}

TSharedPtr<FJsonValue> FPluffConfig::GetRaw(const FString& Name) const
{
    return Values.IsValid() ? Values->TryGetField(Name) : TSharedPtr<FJsonValue>();
}

TArray<FString> FPluffConfig::Keys() const
{
    TArray<FString> Result;
    if (Values.IsValid())
    {
        Values->Values.GetKeys(Result);
    }
    return Result;
}

UPluffRotateComponent::UPluffRotateComponent()
{
    PrimaryComponentTick.bCanEverTick = true;
}

void UPluffRotateComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
    Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

    AActor* Owner = GetOwner();
    if (!Owner || Axis.IsNearlyZero())
    {
        return;
    }

    const FQuat Delta(Axis.GetSafeNormal(), FMath::DegreesToRadians(DegreesPerSecond * DeltaTime));
    Owner->AddActorLocalRotation(Delta);
}

UPluffCameraFollowComponent::UPluffCameraFollowComponent()
{
    PrimaryComponentTick.bCanEverTick = true;
}

void UPluffCameraFollowComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
    Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

    AActor* Owner = GetOwner();
    if (!Owner || !Target.IsValid())
    {
        return;
    }

    const FVector TargetLocation = Target->GetActorLocation();
    FVector ActiveOffset = Offset;
    float Distance = Offset.Size();
    const UWorld* World = GetWorld();
    APlayerController* Controller = World ? World->GetFirstPlayerController() : nullptr;
    if (ZoomStepCm > 0.0f)
    {
        if (CurrentDistanceCm <= 0.0f)
        {
            CurrentDistanceCm = FMath::Clamp(Offset.Size(), ZoomMinCm, ZoomMaxCm);
        }
        if (Controller)
        {
            const float Wheel = Controller->GetInputAnalogKeyState(EKeys::MouseWheelAxis);
            CurrentDistanceCm = FMath::Clamp(CurrentDistanceCm - Wheel * ZoomStepCm, ZoomMinCm, ZoomMaxCm);
        }
        Distance = CurrentDistanceCm;
        ActiveOffset = Offset.GetSafeNormal() * CurrentDistanceCm;
    }
    if (OrbitSensitivity > 0.0f)
    {
        if (!bOrbitReady)
        {
            const float Length = FMath::Max(Offset.Size(), KINDA_SMALL_NUMBER);
            OrbitPitch = FMath::Acos(FMath::Clamp(Offset.Z / Length, -1.0f, 1.0f));
            OrbitYaw = FMath::Atan2(Offset.Y, Offset.X);
            bOrbitReady = true;
        }
        if (Controller && Controller->IsInputKeyDown(EKeys::RightMouseButton))
        {
            OrbitYaw -= Controller->GetInputAnalogKeyState(EKeys::MouseX) * OrbitSensitivity;
            OrbitPitch = FMath::Clamp(OrbitPitch + Controller->GetInputAnalogKeyState(EKeys::MouseY) * OrbitSensitivity, OrbitMinPitch, OrbitMaxPitch);
        }
        ActiveOffset = FVector(FMath::Sin(OrbitPitch) * FMath::Cos(OrbitYaw), FMath::Sin(OrbitPitch) * FMath::Sin(OrbitYaw), FMath::Cos(OrbitPitch)) * Distance;
    }
    const FVector Desired = TargetLocation + ActiveOffset;
    const FVector Next = FMath::VInterpTo(Owner->GetActorLocation(), Desired, DeltaTime, SmoothSpeed);
    Owner->SetActorLocation(Next);
    Owner->SetActorRotation(UKismetMathLibrary::FindLookAtRotation(Next, TargetLocation));
}
`
}

export function characterHeader(moduleName) {
  const api = apiMacro(moduleName)
  return `#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputCoreTypes.h"
#include "PluffCharacter.generated.h"

// The player (the "character_controller" component). Keys are polled every tick so
// no input mapping assets are needed.
UCLASS()
class ${api} APluffCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    APluffCharacter();

    virtual void Tick(float DeltaSeconds) override;

    void ConfigureShape(float Radius, float HalfHeight);
    void ConfigureMovement(float SpeedCm, float JumpHeightCm, float GravityScaleValue, bool bInCameraRelative);
    void ConfigureKeys(const TArray<FKey>& Forward, const TArray<FKey>& Backward, const TArray<FKey>& Left, const TArray<FKey>& Right, const TArray<FKey>& Jump);

    // Holding any run key multiplies the walk speed. A rate of 0 keeps the engine default for that phase.
    void ConfigureRun(float Multiplier, const TArray<FKey>& Keys, float AccelerationCm, float DecelerationCm);

    // Movement is relative to this actor's yaw when camera-relative movement is on.
    TWeakObjectPtr<AActor> ViewReference;

private:
    // Each action can be bound to several keys; any one of them triggers it.
    TArray<FKey> ForwardKeys;
    TArray<FKey> BackwardKeys;
    TArray<FKey> LeftKeys;
    TArray<FKey> RightKeys;
    TArray<FKey> JumpKeys;
    TArray<FKey> RunKeys;
    float RunMultiplier = 0.0f;
    float WalkSpeedCm = 0.0f;
    bool bCameraRelative = false;
};
`
}

export function characterSource(moduleName) {
  return `#include "PluffCharacter.h"

#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Math/RotationMatrix.h"

namespace
{
    bool AnyKeyDown(const APlayerController* Controller, const TArray<FKey>& Keys)
    {
        for (const FKey& Key : Keys)
        {
            if (Controller->IsInputKeyDown(Key)) { return true; }
        }
        return false;
    }

    bool AnyKeyJustPressed(const APlayerController* Controller, const TArray<FKey>& Keys)
    {
        for (const FKey& Key : Keys)
        {
            if (Controller->WasInputKeyJustPressed(Key)) { return true; }
        }
        return false;
    }

    bool AnyKeyJustReleased(const APlayerController* Controller, const TArray<FKey>& Keys)
    {
        for (const FKey& Key : Keys)
        {
            if (Controller->WasInputKeyJustReleased(Key)) { return true; }
        }
        return false;
    }
}

APluffCharacter::APluffCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    bUseControllerRotationPitch = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationRoll = false;

    UCharacterMovementComponent* MovementComponent = GetCharacterMovement();
    MovementComponent->bOrientRotationToMovement = true;
    MovementComponent->RotationRate = FRotator(0.0f, 540.0f, 0.0f);

    ForwardKeys = { EKeys::W };
    BackwardKeys = { EKeys::S };
    LeftKeys = { EKeys::A };
    RightKeys = { EKeys::D };
    JumpKeys = { EKeys::SpaceBar };
}

void APluffCharacter::ConfigureShape(float Radius, float HalfHeight)
{
    GetCapsuleComponent()->SetCapsuleSize(Radius, FMath::Max(HalfHeight, Radius));
}

void APluffCharacter::ConfigureMovement(float SpeedCm, float JumpHeightCm, float GravityScaleValue, bool bInCameraRelative)
{
    UCharacterMovementComponent* MovementComponent = GetCharacterMovement();
    MovementComponent->MaxWalkSpeed = SpeedCm;
    WalkSpeedCm = SpeedCm;
    MovementComponent->GravityScale = GravityScaleValue;

    // v = sqrt(2 * g * h), with g = 980 cm/s^2 * gravity scale.
    const float Gravity = 980.0f * GravityScaleValue;
    MovementComponent->JumpZVelocity = FMath::Sqrt(2.0f * Gravity * FMath::Max(JumpHeightCm, 0.0f));

    bCameraRelative = bInCameraRelative;
}

void APluffCharacter::ConfigureKeys(const TArray<FKey>& Forward, const TArray<FKey>& Backward, const TArray<FKey>& Left, const TArray<FKey>& Right, const TArray<FKey>& Jump)
{
    ForwardKeys = Forward;
    BackwardKeys = Backward;
    LeftKeys = Left;
    RightKeys = Right;
    JumpKeys = Jump;
}

void APluffCharacter::ConfigureRun(float Multiplier, const TArray<FKey>& Keys, float AccelerationCm, float DecelerationCm)
{
    RunMultiplier = Multiplier;
    RunKeys = Keys;

    UCharacterMovementComponent* MovementComponent = GetCharacterMovement();
    if (AccelerationCm > 0.0f)
    {
        MovementComponent->MaxAcceleration = AccelerationCm;
    }
    if (DecelerationCm > 0.0f)
    {
        MovementComponent->BrakingDecelerationWalking = DecelerationCm;
    }
}

void APluffCharacter::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);

    APlayerController* PlayerController = Cast<APlayerController>(GetController());
    if (!PlayerController)
    {
        return;
    }

    float Forward = 0.0f;
    float Right = 0.0f;
    if (AnyKeyDown(PlayerController, ForwardKeys)) { Forward += 1.0f; }
    if (AnyKeyDown(PlayerController, BackwardKeys)) { Forward -= 1.0f; }
    if (AnyKeyDown(PlayerController, RightKeys)) { Right += 1.0f; }
    if (AnyKeyDown(PlayerController, LeftKeys)) { Right -= 1.0f; }

    if (RunMultiplier > 0.0f && RunKeys.Num() > 0)
    {
        GetCharacterMovement()->MaxWalkSpeed = WalkSpeedCm * (AnyKeyDown(PlayerController, RunKeys) ? RunMultiplier : 1.0f);
    }

    if (AnyKeyJustPressed(PlayerController, JumpKeys))
    {
        Jump();
    }
    if (AnyKeyJustReleased(PlayerController, JumpKeys))
    {
        StopJumping();
    }

    FRotator YawOnly = FRotator::ZeroRotator;
    if (bCameraRelative && ViewReference.IsValid())
    {
        YawOnly.Yaw = ViewReference->GetActorRotation().Yaw;
    }

    const FRotationMatrix YawMatrix(YawOnly);
    const FVector Direction = YawMatrix.GetUnitAxis(EAxis::X) * Forward + YawMatrix.GetUnitAxis(EAxis::Y) * Right;
    if (!Direction.IsNearlyZero())
    {
        AddMovementInput(Direction.GetSafeNormal(), 1.0f);
    }
}
`
}

export function gameModeHeader(moduleName) {
  const api = apiMacro(moduleName)
  return `#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "PluffGameMode.generated.h"

class AActor;
class APluffCharacter;
class ASkyLight;
class FJsonObject;
class UMaterialInterface;
class UPluffCameraFollowComponent;
class UStaticMesh;
class UStaticMeshComponent;

struct FPluffPendingFollow
{
    TWeakObjectPtr<UPluffCameraFollowComponent> Component;
    FString TargetName;
};

// The properties a Tatemono set on an object, applied once the whole scene exists.
struct FPluffPendingProperties
{
    TWeakObjectPtr<AActor> Actor;
    TSharedPtr<FJsonObject> Properties;
    FString ObjectName;
};

// A component the Tatemono declared itself, attached once the whole scene exists.
struct FPluffPendingCustom
{
    TWeakObjectPtr<AActor> Actor;
    FString ClassPath;
    FString ComponentName;
    TSharedPtr<FJsonObject> Config;
};

// Reads Content/PluffScenes/<scene>.json and builds the scene when the game starts.
// Pass -PluffScene=<name> on the command line to start a different declared scene.
UCLASS()
class ${api} APluffGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    APluffGameMode();

    virtual void BeginPlay() override;

private:
    bool LoadSceneFile(const FString& SceneKey, TSharedPtr<FJsonObject>& OutScene) const;
    void BuildEnvironment(const TSharedPtr<FJsonObject>& Scene);
    AActor* SpawnNode(const TSharedPtr<FJsonObject>& Node, AActor* Parent);
    UStaticMesh* MeshForType(const FString& Type) const;
    void ApplyColor(UStaticMeshComponent* Mesh, const FString& Hex);
    void ResolveFollowTargets();
    void ResolveCustomComponents();
    void ApplyNodeProperties();
    void ShowError(const FString& Message) const;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CubeMesh;

    UPROPERTY()
    TObjectPtr<UStaticMesh> SphereMesh;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CylinderMesh;

    UPROPERTY()
    TObjectPtr<UStaticMesh> ConeMesh;

    UPROPERTY()
    TObjectPtr<UStaticMesh> PlaneMesh;

    UPROPERTY()
    TObjectPtr<UMaterialInterface> ShapeMaterial;

    TMap<FString, TWeakObjectPtr<AActor>> SpawnedByName;
    TArray<FPluffPendingFollow> PendingFollows;
    TArray<FPluffPendingCustom> PendingCustoms;
    TArray<FPluffPendingProperties> PendingProperties;
    TWeakObjectPtr<AActor> MainCamera;
    TWeakObjectPtr<APluffCharacter> Player;
    TWeakObjectPtr<ASkyLight> SkyLightActor;
};
`
}

export function gameModeSource(moduleName, mainScene) {
  return `#include "PluffGameMode.h"

#include "PluffCharacter.h"
#include "PluffComponents.h"

#include "UObject/EnumProperty.h"
#include "UObject/UnrealType.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Engine/DirectionalLight.h"
#include "Engine/Engine.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/Light.h"
#include "Engine/PointLight.h"
#include "Engine/SkyLight.h"
#include "Engine/SpotLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "UObject/ConstructorHelpers.h"

DEFINE_LOG_CATEGORY_STATIC(LogPluff, Log, All);

namespace
{
    // Scene started when no -PluffScene=<name> is given (the project's main_scene).
    const TCHAR* const MainSceneKey = TEXT("${mainScene}");

    double ReadNumber(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, double Default)
    {
        double Value = Default;
        if (Object.IsValid() && Object->TryGetNumberField(Field, Value))
        {
            return Value;
        }
        return Default;
    }

    // Turns "W,Up" into the key list the character checks; a single key is a list of one.
    TArray<FKey> ParseKeyList(const FString& List)
    {
        TArray<FString> Parts;
        List.ParseIntoArray(Parts, TEXT(","), true);
        TArray<FKey> Keys;
        for (FString& Part : Parts)
        {
            Part.TrimStartAndEndInline();
            if (!Part.IsEmpty())
            {
                Keys.Add(FKey(FName(*Part)));
            }
        }
        return Keys;
    }

    FString ReadString(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, const FString& Default)
    {
        FString Value;
        if (Object.IsValid() && Object->TryGetStringField(Field, Value))
        {
            return Value;
        }
        return Default;
    }

    bool ReadBool(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, bool Default)
    {
        bool Value = Default;
        if (Object.IsValid() && Object->TryGetBoolField(Field, Value))
        {
            return Value;
        }
        return Default;
    }

    bool ReadVector(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, FVector& Out)
    {
        const TArray<TSharedPtr<FJsonValue>>* Array = nullptr;
        if (Object.IsValid() && Object->TryGetArrayField(Field, Array) && Array && Array->Num() == 3)
        {
            Out = FVector((*Array)[0]->AsNumber(), (*Array)[1]->AsNumber(), (*Array)[2]->AsNumber());
            return true;
        }
        return false;
    }

    bool ReadQuat(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, FQuat& Out)
    {
        const TArray<TSharedPtr<FJsonValue>>* Array = nullptr;
        if (Object.IsValid() && Object->TryGetArrayField(Field, Array) && Array && Array->Num() == 4)
        {
            Out = FQuat((*Array)[0]->AsNumber(), (*Array)[1]->AsNumber(), (*Array)[2]->AsNumber(), (*Array)[3]->AsNumber());
            Out.Normalize();
            return true;
        }
        return false;
    }

    // The engine object a property group applies to: the actor itself ("Actor") or one of its components,
    // matched by class name (a parent class name such as MeshComponent matches too).
    UObject* FindPropertyOwner(AActor* Actor, const FString& TypeName)
    {
        if (TypeName == TEXT("Actor"))
        {
            return Actor;
        }
        TArray<UActorComponent*> Components;
        Actor->GetComponents(Components);
        for (UActorComponent* Component : Components)
        {
            for (const UClass* Class = Component->GetClass(); Class; Class = Class->GetSuperClass())
            {
                if (Class->GetName() == TypeName)
                {
                    return Component;
                }
            }
        }
        return nullptr;
    }

    bool ReadNumberArray(const TSharedPtr<FJsonValue>& Value, int32 Count, TArray<double>& Out)
    {
        const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
        if (!Value.IsValid() || !Value->TryGetArray(List) || !List || List->Num() != Count)
        {
            return false;
        }
        Out.Reset();
        for (const TSharedPtr<FJsonValue>& Item : *List)
        {
            double Number = 0.0;
            if (!Item.IsValid() || !Item->TryGetNumber(Number))
            {
                return false;
            }
            Out.Add(Number);
        }
        return true;
    }

    // Sets one engine property by name from a JSON value. Returns false when the property is missing or the value
    // does not fit its type. Vectors and rotators are passed exactly as written, with no axis or unit conversion.
    bool SetPropertyFromJson(UObject* Owner, const FString& Name, const TSharedPtr<FJsonValue>& Value)
    {
        FProperty* Property = Owner->GetClass()->FindPropertyByName(FName(*Name));
        if (!Property || !Value.IsValid())
        {
            return false;
        }
        void* Address = Property->ContainerPtrToValuePtr<void>(Owner);

        if (FEnumProperty* EnumProperty = CastField<FEnumProperty>(Property))
        {
            FString Label;
            double Number = 0.0;
            if (Value->TryGetString(Label))
            {
                const int64 Index = EnumProperty->GetEnum()->GetValueByNameString(Label);
                if (Index == INDEX_NONE) { return false; }
                EnumProperty->GetUnderlyingProperty()->SetIntPropertyValue(Address, Index);
                return true;
            }
            if (Value->TryGetNumber(Number))
            {
                EnumProperty->GetUnderlyingProperty()->SetIntPropertyValue(Address, static_cast<int64>(Number));
                return true;
            }
            return false;
        }
        if (FByteProperty* ByteProperty = CastField<FByteProperty>(Property))
        {
            FString Label;
            double Number = 0.0;
            if (ByteProperty->Enum && Value->TryGetString(Label))
            {
                const int64 Index = ByteProperty->Enum->GetValueByNameString(Label);
                if (Index == INDEX_NONE) { return false; }
                ByteProperty->SetIntPropertyValue(Address, Index);
                return true;
            }
            if (Value->TryGetNumber(Number))
            {
                ByteProperty->SetIntPropertyValue(Address, static_cast<int64>(Number));
                return true;
            }
            return false;
        }
        if (FBoolProperty* BoolProperty = CastField<FBoolProperty>(Property))
        {
            bool Flag = false;
            if (!Value->TryGetBool(Flag)) { return false; }
            BoolProperty->SetPropertyValue(Address, Flag);
            return true;
        }
        if (FNumericProperty* NumericProperty = CastField<FNumericProperty>(Property))
        {
            double Number = 0.0;
            if (!Value->TryGetNumber(Number)) { return false; }
            if (NumericProperty->IsFloatingPoint())
            {
                NumericProperty->SetFloatingPointPropertyValue(Address, Number);
            }
            else
            {
                NumericProperty->SetIntPropertyValue(Address, static_cast<int64>(FMath::RoundToInt64(Number)));
            }
            return true;
        }
        if (FStrProperty* StringProperty = CastField<FStrProperty>(Property))
        {
            FString Text;
            if (!Value->TryGetString(Text)) { return false; }
            StringProperty->SetPropertyValue(Address, Text);
            return true;
        }
        if (FNameProperty* NameProperty = CastField<FNameProperty>(Property))
        {
            FString Text;
            if (!Value->TryGetString(Text)) { return false; }
            NameProperty->SetPropertyValue(Address, FName(*Text));
            return true;
        }
        if (FStructProperty* StructProperty = CastField<FStructProperty>(Property))
        {
            TArray<double> Numbers;
            FString Hex;
            if (StructProperty->Struct == TBaseStructure<FVector>::Get())
            {
                if (!ReadNumberArray(Value, 3, Numbers)) { return false; }
                *static_cast<FVector*>(Address) = FVector(Numbers[0], Numbers[1], Numbers[2]);
                return true;
            }
            if (StructProperty->Struct == TBaseStructure<FVector2D>::Get())
            {
                if (!ReadNumberArray(Value, 2, Numbers)) { return false; }
                *static_cast<FVector2D*>(Address) = FVector2D(Numbers[0], Numbers[1]);
                return true;
            }
            if (StructProperty->Struct == TBaseStructure<FRotator>::Get())
            {
                if (!ReadNumberArray(Value, 3, Numbers)) { return false; }
                *static_cast<FRotator*>(Address) = FRotator(Numbers[0], Numbers[1], Numbers[2]);
                return true;
            }
            if (StructProperty->Struct == TBaseStructure<FLinearColor>::Get())
            {
                if (Value->TryGetString(Hex))
                {
                    *static_cast<FLinearColor*>(Address) = FLinearColor::FromSRGBColor(FColor::FromHex(Hex));
                    return true;
                }
                if (ReadNumberArray(Value, 4, Numbers))
                {
                    *static_cast<FLinearColor*>(Address) = FLinearColor(Numbers[0], Numbers[1], Numbers[2], Numbers[3]);
                    return true;
                }
                if (ReadNumberArray(Value, 3, Numbers))
                {
                    *static_cast<FLinearColor*>(Address) = FLinearColor(Numbers[0], Numbers[1], Numbers[2], 1.0);
                    return true;
                }
                return false;
            }
            if (StructProperty->Struct == TBaseStructure<FColor>::Get())
            {
                if (!Value->TryGetString(Hex)) { return false; }
                *static_cast<FColor*>(Address) = FColor::FromHex(Hex);
                return true;
            }
        }
        return false;
    }

    TSharedPtr<FJsonObject> ReadObject(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field)
    {
        const TSharedPtr<FJsonObject>* Child = nullptr;
        if (Object.IsValid() && Object->TryGetObjectField(Field, Child) && Child)
        {
            return *Child;
        }
        return nullptr;
    }

    TSharedPtr<FJsonObject> AsObject(const TSharedPtr<FJsonValue>& Value)
    {
        if (Value.IsValid())
        {
            return Value->AsObject();
        }
        return nullptr;
    }

    TSharedPtr<FJsonObject> FindComponent(const TSharedPtr<FJsonObject>& Node, const TCHAR* Type)
    {
        const TArray<TSharedPtr<FJsonValue>>* Components = nullptr;
        if (Node.IsValid() && Node->TryGetArrayField(TEXT("components"), Components) && Components)
        {
            for (const TSharedPtr<FJsonValue>& Value : *Components)
            {
                const TSharedPtr<FJsonObject> Component = AsObject(Value);
                if (Component.IsValid() && ReadString(Component, TEXT("type"), FString()) == Type)
                {
                    return Component;
                }
            }
        }
        return nullptr;
    }

    // "#RRGGBB" (sRGB) to the linear color Unreal materials and lights expect.
    FLinearColor ColorFromHex(const FString& Hex)
    {
        return FLinearColor::FromSRGBColor(FColor::FromHex(Hex));
    }
}

APluffGameMode::APluffGameMode()
{
    // The scene spawns and possesses the player itself.
    DefaultPawnClass = nullptr;

    // Hard references so the cooker packages these engine assets.
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereFinder(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> ConeFinder(TEXT("/Engine/BasicShapes/Cone.Cone"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> PlaneFinder(TEXT("/Engine/BasicShapes/Plane.Plane"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));

    if (CubeFinder.Succeeded()) { CubeMesh = CubeFinder.Object; }
    if (SphereFinder.Succeeded()) { SphereMesh = SphereFinder.Object; }
    if (CylinderFinder.Succeeded()) { CylinderMesh = CylinderFinder.Object; }
    if (ConeFinder.Succeeded()) { ConeMesh = ConeFinder.Object; }
    if (PlaneFinder.Succeeded()) { PlaneMesh = PlaneFinder.Object; }
    if (MaterialFinder.Succeeded()) { ShapeMaterial = MaterialFinder.Object; }
}

void APluffGameMode::ShowError(const FString& Message) const
{
    UE_LOG(LogPluff, Error, TEXT("%s"), *Message);
    if (GEngine)
    {
        GEngine->AddOnScreenDebugMessage(-1, 30.0f, FColor::Red, Message);
    }
}

UStaticMesh* APluffGameMode::MeshForType(const FString& Type) const
{
    if (Type == TEXT("cube")) { return CubeMesh; }
    if (Type == TEXT("sphere")) { return SphereMesh; }
    if (Type == TEXT("cylinder")) { return CylinderMesh; }
    if (Type == TEXT("cone")) { return ConeMesh; }
    if (Type == TEXT("plane")) { return PlaneMesh; }
    return nullptr;
}

bool APluffGameMode::LoadSceneFile(const FString& SceneKey, TSharedPtr<FJsonObject>& OutScene) const
{
    if (SceneKey.IsEmpty() || SceneKey.Contains(TEXT("/")) || SceneKey.Contains(TEXT("\\\\")) || SceneKey.Contains(TEXT("..")))
    {
        ShowError(FString::Printf(TEXT("Invalid Pluff scene name: %s"), *SceneKey));
        return false;
    }

    const FString Path = FPaths::Combine(FPaths::ProjectContentDir(), TEXT("PluffScenes"), SceneKey + TEXT(".json"));
    FString Text;
    if (!FFileHelper::LoadFileToString(Text, *Path))
    {
        ShowError(FString::Printf(TEXT("Pluff scene file not found: %s"), *Path));
        return false;
    }

    const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Text);
    if (!FJsonSerializer::Deserialize(Reader, OutScene) || !OutScene.IsValid())
    {
        ShowError(FString::Printf(TEXT("Pluff scene file is not valid JSON: %s"), *Path));
        return false;
    }
    return true;
}

void APluffGameMode::BeginPlay()
{
    Super::BeginPlay();

    // Drop listeners left over from a previous level, so they do not pile up.
    if (UPluffGameSubsystem* PluffEvents = UPluffGameSubsystem::Get(this))
    {
        PluffEvents->ClearAll();
    }

    FString SceneKey = MainSceneKey;
    FParse::Value(FCommandLine::Get(), TEXT("PluffScene="), SceneKey);

    TSharedPtr<FJsonObject> Scene;
    if (!LoadSceneFile(SceneKey, Scene))
    {
        return;
    }

    APlayerController* PlayerController = UGameplayStatics::GetPlayerController(this, 0);
    if (PlayerController)
    {
        // The scene picks the view target itself.
        PlayerController->bAutoManageActiveCameraTarget = false;
    }

    BuildEnvironment(Scene);

    const TArray<TSharedPtr<FJsonValue>>* Nodes = nullptr;
    if (Scene->TryGetArrayField(TEXT("nodes"), Nodes) && Nodes)
    {
        for (const TSharedPtr<FJsonValue>& Value : *Nodes)
        {
            const TSharedPtr<FJsonObject> Node = AsObject(Value);
            if (Node.IsValid())
            {
                SpawnNode(Node, nullptr);
            }
        }
    }

    ResolveFollowTargets();
    ResolveCustomComponents();
    ApplyNodeProperties();

    if (Player.IsValid())
    {
        Player->ViewReference = MainCamera;
        if (PlayerController)
        {
            PlayerController->Possess(Player.Get());
        }
    }
    if (PlayerController && MainCamera.IsValid())
    {
        PlayerController->SetViewTarget(MainCamera.Get());
    }
    if (SkyLightActor.IsValid() && SkyLightActor->GetLightComponent())
    {
        SkyLightActor->GetLightComponent()->RecaptureSky();
    }

    UE_LOG(LogPluff, Log, TEXT("Pluff scene \\"%s\\" built."), *SceneKey);
}

void APluffGameMode::BuildEnvironment(const TSharedPtr<FJsonObject>& Scene)
{
    UWorld* World = GetWorld();
    const TSharedPtr<FJsonObject> Environment = ReadObject(Scene, TEXT("environment"));
    if (!World || !Environment.IsValid())
    {
        return;
    }

    const TSharedPtr<FJsonObject> Ambient = ReadObject(Environment, TEXT("ambient"));
    if (Ambient.IsValid())
    {
        ASkyLight* SkyActor = World->SpawnActor<ASkyLight>(ASkyLight::StaticClass(), FTransform::Identity);
        if (SkyActor && SkyActor->GetLightComponent())
        {
            USkyLightComponent* SkyComponent = SkyActor->GetLightComponent();
            SkyComponent->SetMobility(EComponentMobility::Movable);
            SkyComponent->SetIntensity(static_cast<float>(ReadNumber(Ambient, TEXT("intensity"), 1.0)));
            SkyComponent->SetLightColor(ColorFromHex(ReadString(Ambient, TEXT("color"), TEXT("#ffffff"))));
            SkyLightActor = SkyActor;
        }
    }

    const TSharedPtr<FJsonObject> Fog = ReadObject(Environment, TEXT("fog"));
    if (Fog.IsValid())
    {
        AExponentialHeightFog* FogActor = World->SpawnActor<AExponentialHeightFog>(AExponentialHeightFog::StaticClass(), FTransform::Identity);
        if (FogActor && FogActor->GetComponent())
        {
            UExponentialHeightFogComponent* FogComponent = FogActor->GetComponent();
            FogComponent->SetFogDensity(static_cast<float>(ReadNumber(Fog, TEXT("density"), 0.02)));
            const FString FogColor = ReadString(Fog, TEXT("color"), FString());
            if (!FogColor.IsEmpty())
            {
                FogComponent->SetFogInscatteringColor(ColorFromHex(FogColor));
            }
        }
    }
}

void APluffGameMode::ApplyColor(UStaticMeshComponent* Mesh, const FString& Hex)
{
    if (!Mesh || Hex.IsEmpty() || !ShapeMaterial)
    {
        return;
    }

    UMaterialInstanceDynamic* Material = UMaterialInstanceDynamic::Create(ShapeMaterial, Mesh);
    if (!Material)
    {
        return;
    }

    // The engine's BasicShapeMaterial exposes its tint as "Color"; "BaseColor" covers
    // a replacement material that follows the usual naming.
    const FLinearColor Color = ColorFromHex(Hex);
    Material->SetVectorParameterValue(TEXT("Color"), Color);
    Material->SetVectorParameterValue(TEXT("BaseColor"), Color);
    Mesh->SetMaterial(0, Material);
}

AActor* APluffGameMode::SpawnNode(const TSharedPtr<FJsonObject>& Node, AActor* Parent)
{
    UWorld* World = GetWorld();
    if (!World || !Node.IsValid())
    {
        return nullptr;
    }

    const FString Name = ReadString(Node, TEXT("name"), TEXT("Node"));
    const FString Type = ReadString(Node, TEXT("type"), TEXT("empty"));
    const FString Color = ReadString(Node, TEXT("color"), FString());

    FVector Location = FVector::ZeroVector;
    FVector Scale = FVector::OneVector;
    FQuat Rotation = FQuat::Identity;
    ReadVector(Node, TEXT("location"), Location);
    ReadVector(Node, TEXT("scale"), Scale);
    ReadQuat(Node, TEXT("rotation"), Rotation);

    const TSharedPtr<FJsonObject> CharacterSpec = FindComponent(Node, TEXT("character_controller"));
    const TSharedPtr<FJsonObject> PhysicsSpec = FindComponent(Node, TEXT("physics"));
    const TSharedPtr<FJsonObject> RotateSpec = FindComponent(Node, TEXT("rotate"));
    const TSharedPtr<FJsonObject> FollowSpec = FindComponent(Node, TEXT("camera_follow"));

    FActorSpawnParameters SpawnParams;
    SpawnParams.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

    // Top-level nodes spawn in world space; children are attached and positioned below.
    FTransform SpawnTransform = FTransform::Identity;
    if (!Parent)
    {
        SpawnTransform = FTransform(Rotation, Location);
    }

    AActor* Actor = nullptr;
    UStaticMeshComponent* MeshComponent = nullptr;

    if (CharacterSpec.IsValid())
    {
        APluffCharacter* Pawn = World->SpawnActor<APluffCharacter>(APluffCharacter::StaticClass(), SpawnTransform, SpawnParams);
        if (Pawn)
        {
            const float Radius = 50.0f * static_cast<float>(FMath::Max(Scale.X, Scale.Y));
            const float HalfHeight = 50.0f * static_cast<float>(Scale.Z);
            Pawn->ConfigureShape(Radius, HalfHeight);
            Pawn->ConfigureMovement(
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("speed_cm"), 500.0)),
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("jump_height_cm"), 150.0)),
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("gravity_scale"), 2.0)),
                ReadBool(CharacterSpec, TEXT("camera_relative"), false));

            const TSharedPtr<FJsonObject> Keys = ReadObject(CharacterSpec, TEXT("keys"));
            Pawn->ConfigureKeys(
                ParseKeyList(ReadString(Keys, TEXT("forward"), TEXT("W"))),
                ParseKeyList(ReadString(Keys, TEXT("backward"), TEXT("S"))),
                ParseKeyList(ReadString(Keys, TEXT("left"), TEXT("A"))),
                ParseKeyList(ReadString(Keys, TEXT("right"), TEXT("D"))),
                ParseKeyList(ReadString(Keys, TEXT("jump"), TEXT("SpaceBar"))));
            Pawn->ConfigureRun(
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("run_multiplier"), 0.0)),
                ParseKeyList(ReadString(Keys, TEXT("run"), TEXT("LeftShift"))),
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("acceleration_cm"), 0.0)),
                static_cast<float>(ReadNumber(CharacterSpec, TEXT("deceleration_cm"), 0.0)));

            UStaticMesh* VisualMesh = MeshForType(Type);
            if (VisualMesh)
            {
                UStaticMeshComponent* Visual = NewObject<UStaticMeshComponent>(Pawn, TEXT("PluffVisual"));
                Visual->SetStaticMesh(VisualMesh);
                Visual->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                Visual->SetupAttachment(Pawn->GetRootComponent());
                Visual->SetRelativeScale3D(Scale);
                Visual->RegisterComponent();
                ApplyColor(Visual, Color);
            }
            Player = Pawn;
        }
        Actor = Pawn;
    }
    else if (Type == TEXT("camera"))
    {
        ACameraActor* Camera = World->SpawnActor<ACameraActor>(ACameraActor::StaticClass(), SpawnTransform, SpawnParams);
        if (Camera)
        {
            UCameraComponent* CameraComponent = Camera->GetCameraComponent();
            if (CameraComponent)
            {
                if (ReadString(Node, TEXT("projection"), TEXT("perspective")) == TEXT("orthographic"))
                {
                    CameraComponent->SetProjectionMode(ECameraProjectionMode::Orthographic);
                    CameraComponent->SetOrthoWidth(static_cast<float>(ReadNumber(Node, TEXT("ortho_width"), 1000.0)));
                }
                else
                {
                    CameraComponent->SetFieldOfView(static_cast<float>(ReadNumber(Node, TEXT("field_of_view"), 60.0)));
                }
            }
            if (ReadBool(Node, TEXT("main"), false))
            {
                MainCamera = Camera;
            }
        }
        Actor = Camera;
    }
    else if (Type == TEXT("light"))
    {
        const FString LightType = ReadString(Node, TEXT("light_type"), TEXT("directional"));
        ALight* LightActor = nullptr;
        if (LightType == TEXT("point"))
        {
            LightActor = World->SpawnActor<APointLight>(APointLight::StaticClass(), SpawnTransform, SpawnParams);
        }
        else if (LightType == TEXT("spot"))
        {
            LightActor = World->SpawnActor<ASpotLight>(ASpotLight::StaticClass(), SpawnTransform, SpawnParams);
        }
        else
        {
            LightActor = World->SpawnActor<ADirectionalLight>(ADirectionalLight::StaticClass(), SpawnTransform, SpawnParams);
        }

        if (LightActor && LightActor->GetLightComponent())
        {
            ULightComponent* LightComponent = LightActor->GetLightComponent();
            LightComponent->SetMobility(EComponentMobility::Movable);
            // "intensity" is a multiplier on the engine's default for this light type.
            LightComponent->SetIntensity(LightComponent->Intensity * static_cast<float>(ReadNumber(Node, TEXT("intensity"), 1.0)));
            LightComponent->SetCastShadows(ReadBool(Node, TEXT("shadows"), true));
            if (!Color.IsEmpty())
            {
                LightComponent->SetLightColor(ColorFromHex(Color), true);
            }
            if (UPointLightComponent* PointComponent = Cast<UPointLightComponent>(LightComponent))
            {
                PointComponent->SetAttenuationRadius(static_cast<float>(ReadNumber(Node, TEXT("range_cm"), 1000.0)));
            }
            if (USpotLightComponent* SpotComponent = Cast<USpotLightComponent>(LightComponent))
            {
                SpotComponent->SetOuterConeAngle(static_cast<float>(ReadNumber(Node, TEXT("spot_angle"), 15.0)));
            }
        }
        Actor = LightActor;
    }
    else if (UStaticMesh* Mesh = MeshForType(Type))
    {
        AStaticMeshActor* MeshActor = World->SpawnActor<AStaticMeshActor>(AStaticMeshActor::StaticClass(), SpawnTransform, SpawnParams);
        if (MeshActor)
        {
            MeshComponent = MeshActor->GetStaticMeshComponent();
            MeshComponent->SetMobility(EComponentMobility::Movable);
            MeshComponent->SetStaticMesh(Mesh);
            ApplyColor(MeshComponent, Color);
        }
        Actor = MeshActor;
    }
    else
    {
        Actor = World->SpawnActor<AActor>(AActor::StaticClass(), SpawnTransform, SpawnParams);
        if (Actor)
        {
            USceneComponent* Root = NewObject<USceneComponent>(Actor, TEXT("PluffRoot"));
            Actor->SetRootComponent(Root);
            Root->RegisterComponent();
            Actor->SetActorTransform(SpawnTransform);
        }
    }

    if (!Actor)
    {
        UE_LOG(LogPluff, Warning, TEXT("Could not spawn node \\"%s\\" (%s)."), *Name, *Type);
        return nullptr;
    }

    Actor->Tags.Add(FName(*Name));
    SpawnedByName.Add(Name, Actor);

    if (Parent)
    {
        Actor->AttachToActor(Parent, FAttachmentTransformRules::KeepRelativeTransform);
        Actor->SetActorRelativeLocation(Location);
        Actor->SetActorRelativeRotation(Rotation);
        Actor->SetActorRelativeScale3D(Scale);
    }
    else if (!CharacterSpec.IsValid())
    {
        Actor->SetActorScale3D(Scale);
    }

    // "emission" is approximated with a small point light of that color on the node.
    const FString Emission = ReadString(Node, TEXT("emission"), FString());
    if (!Emission.IsEmpty() && Actor->GetRootComponent())
    {
        UPointLightComponent* Glow = NewObject<UPointLightComponent>(Actor, TEXT("PluffEmission"));
        Glow->SetMobility(EComponentMobility::Movable);
        Glow->SetupAttachment(Actor->GetRootComponent());
        Glow->SetLightColor(ColorFromHex(Emission), true);
        Glow->SetAttenuationRadius(300.0f);
        Glow->SetCastShadows(false);
        Glow->RegisterComponent();
    }

    if (PhysicsSpec.IsValid() && MeshComponent)
    {
        MeshComponent->SetCollisionProfileName(TEXT("PhysicsActor"));
        MeshComponent->SetEnableGravity(ReadBool(PhysicsSpec, TEXT("use_gravity"), true));
        MeshComponent->SetMassOverrideInKg(NAME_None, static_cast<float>(ReadNumber(PhysicsSpec, TEXT("mass"), 1.0)), true);
        MeshComponent->SetSimulatePhysics(true);
    }

    if (RotateSpec.IsValid())
    {
        UPluffRotateComponent* Spin = NewObject<UPluffRotateComponent>(Actor, TEXT("PluffRotate"));
        ReadVector(RotateSpec, TEXT("axis"), Spin->Axis);
        Spin->DegreesPerSecond = static_cast<float>(ReadNumber(RotateSpec, TEXT("degrees_per_second"), 45.0));
        Spin->RegisterComponent();
    }

    if (FollowSpec.IsValid())
    {
        UPluffCameraFollowComponent* Follow = NewObject<UPluffCameraFollowComponent>(Actor, TEXT("PluffCameraFollow"));
        ReadVector(FollowSpec, TEXT("offset_cm"), Follow->Offset);
        Follow->SmoothSpeed = static_cast<float>(ReadNumber(FollowSpec, TEXT("smooth_speed"), 8.0));
        Follow->ZoomMinCm = static_cast<float>(ReadNumber(FollowSpec, TEXT("zoom_min_cm"), 0.0));
        Follow->ZoomMaxCm = static_cast<float>(ReadNumber(FollowSpec, TEXT("zoom_max_cm"), 0.0));
        Follow->ZoomStepCm = static_cast<float>(ReadNumber(FollowSpec, TEXT("zoom_step_cm"), 0.0));
        Follow->OrbitSensitivity = static_cast<float>(ReadNumber(FollowSpec, TEXT("orbit_sensitivity"), 0.0));
        Follow->OrbitMinPitch = static_cast<float>(ReadNumber(FollowSpec, TEXT("orbit_min_pitch"), 0.4));
        Follow->OrbitMaxPitch = static_cast<float>(ReadNumber(FollowSpec, TEXT("orbit_max_pitch"), 1.45));
        Follow->RegisterComponent();

        FPluffPendingFollow Pending;
        Pending.Component = Follow;
        Pending.TargetName = ReadString(FollowSpec, TEXT("target"), FString());
        PendingFollows.Add(Pending);
    }

    const TSharedPtr<FJsonObject> NodeProperties = ReadObject(Node, TEXT("properties"));
    if (NodeProperties.IsValid())
    {
        FPluffPendingProperties PendingProps;
        PendingProps.Actor = Actor;
        PendingProps.Properties = NodeProperties;
        PendingProps.ObjectName = ReadString(Node, TEXT("name"), FString());
        PendingProperties.Add(PendingProps);
    }

    const TArray<TSharedPtr<FJsonValue>>* ComponentList = nullptr;
    if (Node->TryGetArrayField(TEXT("components"), ComponentList) && ComponentList)
    {
        for (const TSharedPtr<FJsonValue>& Value : *ComponentList)
        {
            const TSharedPtr<FJsonObject> Spec = AsObject(Value);
            if (Spec.IsValid() && ReadString(Spec, TEXT("type"), FString()) == TEXT("custom"))
            {
                FPluffPendingCustom Pending;
                Pending.Actor = Actor;
                Pending.ClassPath = ReadString(Spec, TEXT("component_path"), FString());
                Pending.ComponentName = ReadString(Spec, TEXT("component"), FString());
                Pending.Config = ReadObject(Spec, TEXT("config"));
                PendingCustoms.Add(Pending);
            }
        }
    }

    const TArray<TSharedPtr<FJsonValue>>* Children = nullptr;
    if (Node->TryGetArrayField(TEXT("children"), Children) && Children)
    {
        for (const TSharedPtr<FJsonValue>& Value : *Children)
        {
            const TSharedPtr<FJsonObject> Child = AsObject(Value);
            if (Child.IsValid())
            {
                SpawnNode(Child, Actor);
            }
        }
    }

    return Actor;
}

void APluffGameMode::ResolveFollowTargets()
{
    for (const FPluffPendingFollow& Pending : PendingFollows)
    {
        const TWeakObjectPtr<AActor>* Found = SpawnedByName.Find(Pending.TargetName);
        if (Pending.Component.IsValid() && Found && Found->IsValid())
        {
            Pending.Component->Target = *Found;
        }
        else
        {
            UE_LOG(LogPluff, Warning, TEXT("camera_follow target \\"%s\\" was not found."), *Pending.TargetName);
        }
    }
    PendingFollows.Empty();
}

// Adds each custom component to its actor and hands it its checked values before it starts.
void APluffGameMode::ResolveCustomComponents()
{
    for (const FPluffPendingCustom& Pending : PendingCustoms)
    {
        AActor* Actor = Pending.Actor.Get();
        UClass* ComponentClass = LoadClass<UActorComponent>(nullptr, *Pending.ClassPath);
        if (!Actor || !ComponentClass)
        {
            UE_LOG(LogPluff, Error, TEXT("Custom component %s needs a UActorComponent class at %s (derive it from UPluffComponent)."), *Pending.ComponentName, *Pending.ClassPath);
            continue;
        }

        UActorComponent* Component = NewObject<UActorComponent>(Actor, ComponentClass);
        if (UPluffComponent* PluffComponent = Cast<UPluffComponent>(Component))
        {
            FPluffConfig Config;
            Config.Values = Pending.Config;
            Config.Actors = &SpawnedByName;
            Config.Game = UPluffGameSubsystem::Get(this);
            PluffComponent->PluffConfigure(Config);
        }
        Component->RegisterComponent();
        Actor->AddInstanceComponent(Component);
    }
    PendingCustoms.Empty();
}

// Sets each property a Tatemono named on its object, after every component exists. A property that cannot be found
// or does not fit its value is logged as a warning and skipped.
void APluffGameMode::ApplyNodeProperties()
{
    for (const FPluffPendingProperties& Pending : PendingProperties)
    {
        AActor* Actor = Pending.Actor.Get();
        if (!Actor || !Pending.Properties.IsValid())
        {
            continue;
        }
        for (const TPair<FString, TSharedPtr<FJsonValue>>& Group : Pending.Properties->Values)
        {
            const TSharedPtr<FJsonObject>* Members = nullptr;
            if (!Group.Value.IsValid() || !Group.Value->TryGetObject(Members) || !Members || !Members->IsValid())
            {
                continue;
            }
            UObject* Owner = FindPropertyOwner(Actor, Group.Key);
            if (!Owner)
            {
                UE_LOG(LogPluff, Warning, TEXT("Object %s has no %s to set properties on."), *Pending.ObjectName, *Group.Key);
                continue;
            }
            for (const TPair<FString, TSharedPtr<FJsonValue>>& Member : (*Members)->Values)
            {
                if (!SetPropertyFromJson(Owner, Member.Key, Member.Value))
                {
                    UE_LOG(LogPluff, Warning, TEXT("Cannot set %s.%s on %s: the property is missing or the value does not fit it."), *Group.Key, *Member.Key, *Pending.ObjectName);
                }
            }
        }
    }
    PendingProperties.Empty();
}
`
}
