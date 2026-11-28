#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "DSFishSchool.generated.h"

class USkeletalMesh;
class UAnimSequence;
class USkeletalMeshComponent;

/** Banc de poissons animes (Quaternius, CC0) qui tourne en boucle dans la crique. Purement cosmetique, local. */
UCLASS()
class DEEPSWEEP_API ADSFishSchool : public AActor
{
	GENERATED_BODY()
public:
	ADSFishSchool();

	UPROPERTY(EditAnywhere, Category = "Fish") TObjectPtr<USkeletalMesh> FishMesh;
	UPROPERTY(EditAnywhere, Category = "Fish") TObjectPtr<UAnimSequence> SwimAnim;
	UPROPERTY(EditAnywhere, Category = "Fish") int32 Count = 8;
	UPROPERTY(EditAnywhere, Category = "Fish") float FishScale = 0.15f;
	/** Rayons de l'ellipse parcourue (cm). */
	UPROPERTY(EditAnywhere, Category = "Fish") FVector2D Radius = FVector2D(1500.f, 900.f);
	UPROPERTY(EditAnywhere, Category = "Fish") float Speed = 350.f;
	/** Dispersion du banc autour de sa trajectoire (cm). */
	UPROPERTY(EditAnywhere, Category = "Fish") float Spread = 250.f;
	UPROPERTY(EditAnywhere, Category = "Fish") float VerticalWave = 150.f;
	/** Rotation a ajouter pour que le museau du modele pointe vers l'avant. */
	UPROPERTY(EditAnywhere, Category = "Fish") float YawOffset = -90.f;

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

private:
	UPROPERTY(Transient) TArray<TObjectPtr<USkeletalMeshComponent>> Fish;
	TArray<FVector> Offsets;
	TArray<float> Phases;
	float Angle = 0.f;
};
