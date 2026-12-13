namespace BabyAlbum.Logic;

/// <summary>
/// 지울 수 있는 사진만 고르고, 한 장 이상일 때만 확인으로 넘어갑니다.
/// </summary>
public static class DeletePick
{
    public static IReadOnlyList<string> Toggle(IReadOnlyList<string> selected, string id, bool allowed)
    {
        if (!allowed || string.IsNullOrWhiteSpace(id)) return selected.ToList();
        var next = selected.ToList();
        if (!next.Remove(id)) next.Add(id);
        return next;
    }

    public static bool CanCommit(int count) => count > 0;
}
