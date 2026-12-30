namespace BabyAlbum.Logic;

/// <summary>격자가 어떤 칸의 썸네일을 먼저 받을지 정합니다.</summary>
public static class GridWindow
{
    public const int FirstScreenCells = 18;

    /// <summary>화면에 가깝거나, 이미 받아 둔 썸네일이면 바로 보여 줍니다.</summary>
    public static bool ShouldLoadThumb(bool nearScreen, bool alreadyCached) =>
        nearScreen || alreadyCached;

    /// <summary>첫 화면에 들어오는 칸만 고릅니다. 스크롤을 되돌릴 때는 보이는 칸을 관찰합니다.</summary>
    public static IReadOnlyList<string> FirstScreenKeys(IReadOnlyList<string> keys, int count = FirstScreenCells)
    {
        if (keys.Count == 0 || count <= 0) return [];
        var take = Math.Min(count, keys.Count);
        var picked = new string[take];
        for (var i = 0; i < take; i++) picked[i] = keys[i];
        return picked;
    }
}
