namespace BabyAlbum.Logic;

/// <summary>
/// 사진을 고르는 일은 대기열에만 넣고, 올리기 버튼을 눌러야 서버로 갑니다.
/// </summary>
public static class UploadStage
{
    public static bool ShouldSend(bool pressedUpload, int stagedCount) =>
        pressedUpload && stagedCount > 0;
}
