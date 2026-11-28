#include "World/DSFishSchool.h"
#include "Components/SkeletalMeshComponent.h"
#include "Animation/AnimSequence.h"
#include "Engine/SkeletalMesh.h"

ADSFishSchool::ADSFishSchool()
{
	PrimaryActorTick.bCanEverTick = true;
	bReplicates = false;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
}

void ADSFishSchool::BeginPlay()
{
	Super::BeginPlay();
	if (!FishMesh || GetNetMode() == NM_DedicatedServer) return;
	Angle = FMath::FRand() * UE_TWO_PI;
	for (int32 i = 0; i < Count; ++i)
	{
		USkeletalMeshComponent* F = NewObject<USkeletalMeshComponent>(this);
		F->SetupAttachment(RootComponent);
		F->SetSkeletalMesh(FishMesh);
		F->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		F->SetCastShadow(Count <= 2);
		F->SetWorldScale3D(FVector(FishScale * FMath::FRandRange(0.8f, 1.2f)));
		F->RegisterComponent();
		if (SwimAnim)
		{
			F->PlayAnimation(SwimAnim, true);
			F->SetPosition(FMath::FRand() * SwimAnim->GetPlayLength());
			F->SetPlayRate(FMath::FRandRange(0.8f, 1.2f));
		}
		Fish.Add(F);
		Offsets.Add(i == 0 ? FVector::ZeroVector : FMath::VRand() * FMath::FRandRange(0.3f, 1.f) * Spread);
		Phases.Add(FMath::FRand() * UE_TWO_PI);
	}
}

void ADSFishSchool::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Fish.Num() == 0) return;
	const float Perim = UE_PI * (Radius.X + Radius.Y);
	Angle += Speed / FMath::Max(1.f, Perim) * UE_TWO_PI * DeltaSeconds;
	const float T = GetWorld()->GetTimeSeconds();
	const FVector C = GetActorLocation();
	const FVector Pos(FMath::Cos(Angle) * Radius.X, FMath::Sin(Angle) * Radius.Y, FMath::Sin(Angle * 2.f) * VerticalWave);
	const FVector Tangent = FVector(-FMath::Sin(Angle) * Radius.X, FMath::Cos(Angle) * Radius.Y, 0.f).GetSafeNormal();
	const float Yaw = Tangent.Rotation().Yaw + YawOffset;
	for (int32 i = 0; i < Fish.Num(); ++i)
	{
		const FVector Wiggle(FMath::Sin(T * 1.3f + Phases[i]) * 40.f, FMath::Cos(T * 1.1f + Phases[i]) * 40.f, FMath::Sin(T * 0.9f + Phases[i]) * 30.f);
		Fish[i]->SetWorldLocationAndRotation(C + Pos + Offsets[i] + Wiggle, FRotator(0.f, Yaw + FMath::Sin(T * 2.f + Phases[i]) * 6.f, 0.f));
	}
}
