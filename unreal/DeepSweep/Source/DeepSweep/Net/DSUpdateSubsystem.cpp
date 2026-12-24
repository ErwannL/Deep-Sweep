#include "Net/DSUpdateSubsystem.h"
#include "DeepSweep.h"
#include "GeneralProjectSettings.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "HAL/PlatformProcess.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
#include "HAL/FileManager.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"

#define UI UI_ST
THIRD_PARTY_INCLUDES_START
#include <openssl/evp.h>
THIRD_PARTY_INCLUDES_END
#undef UI

/** SHA-256 d'un fichier en hexadecimal minuscule, lu par blocs. Vide si la lecture echoue. */
static FString Sha256OfFile(const FString& File)
{
	TUniquePtr<FArchive> Reader(IFileManager::Get().CreateFileReader(*File));
	EVP_MD_CTX* Ctx = EVP_MD_CTX_new();
	if (!Reader || !Ctx || EVP_DigestInit_ex(Ctx, EVP_sha256(), nullptr) != 1) { EVP_MD_CTX_free(Ctx); return FString(); }
	TArray<uint8> Block;
	Block.SetNumUninitialized(1024 * 1024);
	bool bOk = true;
	for (int64 Left = Reader->TotalSize(); bOk && Left > 0;)
	{
		const int64 N = FMath::Min<int64>(Left, Block.Num());
		Reader->Serialize(Block.GetData(), N);
		bOk = !Reader->IsError() && EVP_DigestUpdate(Ctx, Block.GetData(), size_t(N)) == 1;
		Left -= N;
	}
	uint8 Hash[EVP_MAX_MD_SIZE];
	unsigned int Len = 0;
	bOk = bOk && EVP_DigestFinal_ex(Ctx, Hash, &Len) == 1;
	EVP_MD_CTX_free(Ctx);
	return bOk ? BytesToHex(Hash, int32(Len)).ToLower() : FString();
}

void UDSUpdateSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	Recheck();
}

FString UDSUpdateSubsystem::GetLocalVersion() const
{
	return GetDefault<UGeneralProjectSettings>()->ProjectVersion;
}

bool UDSUpdateSubsystem::IsNewer(const FString& Remote, const FString& Local)
{
	auto Parse = [](FString V)
	{
		V.RemoveFromStart(TEXT("v"));
		V.RemoveFromStart(TEXT("V"));
		TArray<FString> P;
		V.ParseIntoArray(P, TEXT("."));
		TArray<int32> N;
		for (int32 i = 0; i < 3; ++i) N.Add(P.IsValidIndex(i) ? FCString::Atoi(*P[i]) : 0);
		return N;
	};
	const TArray<int32> R = Parse(Remote), L = Parse(Local);
	for (int32 i = 0; i < 3; ++i)
	{
		if (R[i] != L[i]) return R[i] > L[i];
	}
	return false;
}

void UDSUpdateSubsystem::Recheck()
{
	if (FParse::Param(FCommandLine::Get(), TEXT("NoUpdateCheck")) || GIsEditor) { State = EDSUpdateState::UpToDate; return; }
	State = EDSUpdateState::Checking;
	TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Req = FHttpModule::Get().CreateRequest();
	Req->SetURL(LatestApi);
	Req->SetVerb(TEXT("GET"));
	Req->SetHeader(TEXT("Accept"), TEXT("application/vnd.github+json"));
	Req->SetHeader(TEXT("User-Agent"), TEXT("DeepSweep-Game"));
	Req->SetTimeout(8.f);
	TWeakObjectPtr<UDSUpdateSubsystem> Self(this);
	Req->OnProcessRequestComplete().BindLambda([Self](FHttpRequestPtr, FHttpResponsePtr Resp, bool bOk)
	{
		if (!Self.IsValid()) return;
		UDSUpdateSubsystem* S = Self.Get();
		TSharedPtr<FJsonObject> Json;
		if (!bOk || !Resp.IsValid() || Resp->GetResponseCode() != 200
			|| !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Resp->GetContentAsString()), Json) || !Json.IsValid())
		{
			S->State = EDSUpdateState::Offline; // pas d'Internet : on laisse jouer
			UE_LOG(LogDeepSweep, Log, TEXT("Mise a jour : verification impossible (hors ligne ?)"));
			S->OnChanged.Broadcast();
			return;
		}
		S->LatestVersion = Json->GetStringField(TEXT("tag_name"));
		S->DownloadUrl = Json->GetStringField(TEXT("html_url"));
		Json->TryGetStringField(TEXT("body"), S->ReleaseNotes);
		const TArray<TSharedPtr<FJsonValue>>* Assets = nullptr;
		if (Json->TryGetArrayField(TEXT("assets"), Assets))
			for (const TSharedPtr<FJsonValue>& A : *Assets)
			{
				const TSharedPtr<FJsonObject> O = A->AsObject();
				FString Name, Url;
				if (O.IsValid() && O->TryGetStringField(TEXT("name"), Name) && Name.EndsWith(TEXT(".exe")) && O->TryGetStringField(TEXT("browser_download_url"), Url))
				{
					S->DownloadUrl = Url; // l'installateur en priorite
					S->InstallerUrl = Url;
					FString Digest;
					S->InstallerSha256 = O->TryGetStringField(TEXT("digest"), Digest) && Digest.RemoveFromStart(TEXT("sha256:")) ? Digest.ToLower() : FString();
					int64 Size = 0;
					if (O->TryGetNumberField(TEXT("size"), Size)) S->TotalBytes = Size;
					break;
				}
			}
		const bool bNewer = IsNewer(S->LatestVersion, S->GetLocalVersion());
		S->State = bNewer ? EDSUpdateState::UpdateRequired : EDSUpdateState::UpToDate;
		UE_LOG(LogDeepSweep, Log, TEXT("Mise a jour : locale %s, derniere %s -> %s"), *S->GetLocalVersion(), *S->LatestVersion, bNewer ? TEXT("MISE A JOUR REQUISE") : TEXT("a jour"));
		S->OnChanged.Broadcast();
	});
	Req->ProcessRequest();
}

void UDSUpdateSubsystem::OpenDownload() const
{
	const FString Url = DownloadUrl.IsEmpty() ? FString(TEXT("https://github.com/ErwannL/Deep-Sweep/releases/latest")) : DownloadUrl;
	FPlatformProcess::LaunchURL(*Url, nullptr, nullptr);
}

void UDSUpdateSubsystem::StartInstall()
{
	if (State == EDSUpdateState::Downloading || State == EDSUpdateState::Installing) return;
	// Sans empreinte pour verifier le fichier, on n'execute rien : le joueur telecharge depuis la page GitHub.
	if (InstallerUrl.IsEmpty() || InstallerSha256.IsEmpty()) { OpenDownload(); return; }
	const FString Dir = FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir() / TEXT("Update"));
	IFileManager::Get().MakeDirectory(*Dir, true);
	const FString File = Dir / FString::Printf(TEXT("DeepSweep-Setup-%s.exe"), *LatestVersion);
	FArchive* Writer = IFileManager::Get().CreateFileWriter(*File);
	if (!Writer) { State = EDSUpdateState::Failed; Error = TEXT("Impossible d'ecrire le fichier de mise a jour."); OnChanged.Broadcast(); return; }
	TSharedRef<FArchive> Stream = MakeShareable(Writer);
	ReceivedBytes = 0;
	Error.Reset();
	State = EDSUpdateState::Downloading;
	OnChanged.Broadcast();

	TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Req = FHttpModule::Get().CreateRequest();
	Req->SetURL(InstallerUrl);
	Req->SetVerb(TEXT("GET"));
	Req->SetHeader(TEXT("User-Agent"), TEXT("DeepSweep-Game"));
	Req->SetTimeout(1800.f);
	Req->SetResponseBodyReceiveStream(Stream); // ecrit directement sur le disque (pas 400 Mo en memoire)
	TWeakObjectPtr<UDSUpdateSubsystem> Self(this);
	Req->OnRequestProgress64().BindLambda([Self](FHttpRequestPtr, uint64, uint64 Received)
	{
		if (Self.IsValid()) Self->ReceivedBytes = int64(Received);
	});
	Req->OnProcessRequestComplete().BindLambda([Self, File, Stream](FHttpRequestPtr, FHttpResponsePtr Resp, bool bOk)
	{
		Stream->Close();
		if (!Self.IsValid()) return;
		UDSUpdateSubsystem* S = Self.Get();
		const int32 Code = Resp.IsValid() ? Resp->GetResponseCode() : 0;
		const int64 Size = IFileManager::Get().FileSize(*File);
		if (!bOk || Code != 200 || Size < 1024 * 1024)
		{
			S->State = EDSUpdateState::Failed;
			S->Error = FString::Printf(TEXT("Le telechargement a echoue (code %d). Verifie ta connexion et reessaie."), Code);
			UE_LOG(LogDeepSweep, Warning, TEXT("Mise a jour : %s"), *S->Error);
			S->OnChanged.Broadcast();
			return;
		}
#if !UE_BUILD_SHIPPING
		if (FParse::Param(FCommandLine::Get(), TEXT("CorruptUpdate"))) // test : un octet de trop doit suffire a tout refuser
			FFileHelper::SaveStringToFile(TEXT("x"), *File, FFileHelper::EEncodingOptions::ForceAnsi, &IFileManager::Get(), FILEWRITE_Append);
#endif
		const FString Sha256 = Sha256OfFile(File);
		if (Sha256 != S->InstallerSha256)
		{
			IFileManager::Get().Delete(*File);
			S->State = EDSUpdateState::Failed;
			S->Error = TEXT("Le fichier telecharge est abime ou modifie, il n'a pas ete installe. Reessaie.");
			UE_LOG(LogDeepSweep, Warning, TEXT("Mise a jour : SHA-256 %s recu, %s attendu"), *Sha256, *S->InstallerSha256);
			S->OnChanged.Broadcast();
			return;
		}
		S->ReceivedBytes = Size;
		S->State = EDSUpdateState::Installing;
		S->OnChanged.Broadcast();
		UE_LOG(LogDeepSweep, Log, TEXT("Mise a jour : installateur telecharge et verifie (%lld octets), lancement silencieux"), Size);
#if !UE_BUILD_SHIPPING
		if (FParse::Param(FCommandLine::Get(), TEXT("NoInstall"))) return; // test : tout verifier sans rien installer
#endif
		// Installation silencieuse : l'installateur ferme/attend le jeu, remplace les fichiers puis relance Deep Sweep
		FProcHandle H = FPlatformProcess::CreateProc(*File, TEXT("/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /SP-"), true, false, false, nullptr, 0, nullptr, nullptr);
		if (!H.IsValid())
		{
			S->State = EDSUpdateState::Failed;
			S->Error = TEXT("Impossible de lancer l'installateur.");
			S->OnChanged.Broadcast();
			return;
		}
		UWorld* W = S->GetGameInstance() ? S->GetGameInstance()->GetWorld() : nullptr;
		UKismetSystemLibrary::QuitGame(W, nullptr, EQuitPreference::Quit, false);
	});
	Req->ProcessRequest();
}
