namespace BabyAlbum.Services;

public interface IExternalSignIn
{
    bool IsEnabled { get; }
    string ProviderName { get; }
    Task SignInAsync();
}

/// <summary>
/// Google 로그인 자리입니다. 버튼은 보이지만, 플래그가 꺼져 있으면 눌리지 않습니다.
/// OAuth를 붙일 때 이 클래스의 SignInAsync만 실제 리다이렉트로 바꾸면 됩니다.
/// </summary>
public sealed class GoogleSignInPlaceholder : IExternalSignIn
{
    public bool IsEnabled => FeatureFlags.GoogleLoginEnabled;
    public string ProviderName => "Google";

    public Task SignInAsync()
    {
        throw new NotSupportedException("Google 로그인은 아직 연결되지 않았어요.");
    }
}
