namespace BabyAlbum.Logic;

public sealed record UploaderAvatar(string Icon, string Color);

/// <summary>올린 사람 아이콘. 고르지 않은 이름은 항상 같은 기본값을 받습니다.</summary>
public static class UploaderAvatars
{
    public static readonly string[] Icons =
    [
        "bear", "rabbit", "puppy", "cat", "sun", "moon", "star", "flower",
        "heart", "camera", "sprout", "cloud", "bottle", "crown", "chick", "leaf",
    ];

    public static readonly string[] Colors =
    [
        "#f8c9b8", "#f6d7a7", "#f3c6d8", "#cde8d4", "#c9d8f2", "#e7d4f5", "#f7e3c4", "#d5e8e4",
    ];

    public static bool Allowed(string? icon, string? color) =>
        Icons.Contains(icon ?? "", StringComparer.Ordinal)
        && Colors.Contains((color ?? "").ToLowerInvariant(), StringComparer.Ordinal);

    public static UploaderAvatar For(string? name)
    {
        var key = string.IsNullOrWhiteSpace(name) ? "가족" : name.Trim();
        var hash = 0;
        foreach (var ch in key)
            hash = unchecked(hash * 31 + ch);
        var index = hash == int.MinValue ? 0 : Math.Abs(hash);
        return new UploaderAvatar(Icons[index % Icons.Length], Colors[(index / Icons.Length) % Colors.Length]);
    }
}
