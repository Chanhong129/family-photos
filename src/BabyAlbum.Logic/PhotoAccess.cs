namespace BabyAlbum.Logic;

/// <summary>
/// 관리자는 모든 사진을 지울 수 있고, 그 외에는 본인이 올린 사진만 지울 수 있습니다.
/// </summary>
public static class PhotoAccess
{
    public static string Norm(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "";
        var parts = name.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return string.Join(' ', parts);
    }

    public static bool CanDelete(bool isAdmin, string? actorId, string? actorName, string? photoMemberId, string? photoUploader)
    {
        if (isAdmin) return true;
        if (!string.IsNullOrWhiteSpace(actorId) && !string.IsNullOrWhiteSpace(photoMemberId)
            && string.Equals(actorId.Trim(), photoMemberId.Trim(), StringComparison.OrdinalIgnoreCase))
            return true;
        var mine = Norm(actorName);
        var theirs = Norm(photoUploader);
        return mine.Length > 0 && string.Equals(mine, theirs, StringComparison.Ordinal);
    }
}
