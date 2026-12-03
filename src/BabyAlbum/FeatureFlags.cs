namespace BabyAlbum;

/// <summary>
/// 아직 연결하지 않은 기능의 스위치입니다.
/// Google 로그인을 붙일 때는 이 값을 true로 바꾸고
/// <see cref="Services.GoogleSignInPlaceholder"/> 를 실제 OAuth 구현으로 교체하면 됩니다.
/// </summary>
public static class FeatureFlags
{
    public const bool GoogleLoginEnabled = false;
}

public static class MediaKinds
{
    public const string Photo = "photo";

    /// <summary>
    /// 동영상은 아직 올리지 않습니다. DB의 media_kind 와 업로드 API의 video 분기가 자리입니다.
    /// </summary>
    public const string Video = "video";
}
