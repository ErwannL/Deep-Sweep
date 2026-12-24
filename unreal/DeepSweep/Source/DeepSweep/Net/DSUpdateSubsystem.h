#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "DSUpdateSubsystem.generated.h"

UENUM()
enum class EDSUpdateState : uint8 { Checking, UpToDate, UpdateRequired, Offline, Downloading, Installing, Failed };

/**
 * Verifie au lancement la derniere version publiee sur GitHub (releases/latest).
 * Si elle est plus recente que celle du jeu, le menu bloque les parties et propose le telechargement.
 */
UCLASS()
class DEEPSWEEP_API UDSUpdateSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	static constexpr const TCHAR* LatestApi = TEXT("https://api.github.com/repos/ErwannL/Deep-Sweep/releases/latest");

	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	EDSUpdateState GetState() const { return State; }
	bool IsPlayBlocked() const { return State == EDSUpdateState::UpdateRequired || State >= EDSUpdateState::Downloading; }
	/** Telecharge l'installateur dans le jeu (barre de progression), l'execute en silencieux puis ferme le jeu (il se relance tout seul). */
	void StartInstall();
	float GetProgress() const { return TotalBytes > 0 ? float(double(ReceivedBytes) / double(TotalBytes)) : 0.f; }
	int64 GetReceivedBytes() const { return ReceivedBytes; }
	int64 GetTotalBytes() const { return TotalBytes; }
	const FString& GetReleaseNotes() const { return ReleaseNotes; }
	const FString& GetError() const { return Error; }
	FString GetLocalVersion() const;
	const FString& GetLatestVersion() const { return LatestVersion; }
	/** Lien direct vers l'installateur (ou la page de la release). */
	const FString& GetDownloadUrl() const { return DownloadUrl; }
	void OpenDownload() const;
	void Recheck();

	DECLARE_MULTICAST_DELEGATE(FOnChanged);
	FOnChanged OnChanged;

	/** "0.3.1" > "0.3.0" ? (tolere un "v" devant). */
	static bool IsNewer(const FString& Remote, const FString& Local);

private:
	EDSUpdateState State = EDSUpdateState::Checking;
	FString LatestVersion;
	FString DownloadUrl;
	FString InstallerUrl;
	/** SHA-256 de l'installateur annonce par GitHub, en hexadecimal minuscule. */
	FString InstallerSha256;
	FString ReleaseNotes;
	FString Error;
	int64 TotalBytes = 0;
	TAtomic<int64> ReceivedBytes{0};
};
