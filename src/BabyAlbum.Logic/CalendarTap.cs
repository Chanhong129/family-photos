namespace BabyAlbum.Logic;

/// <summary>
/// 달력은 한 번 누르면 고르기만 하고, 같은 날을 다시 눌렀을 때 사진이 있으면 피드로 갑니다.
/// </summary>
public static class CalendarTap
{
    public enum Result { Select, OpenFeed, Stay }

    public static Result Next(string? selected, string tapped, bool hasPhotos)
    {
        if (!string.Equals(selected, tapped, StringComparison.Ordinal))
            return Result.Select;
        return hasPhotos ? Result.OpenFeed : Result.Stay;
    }
}
