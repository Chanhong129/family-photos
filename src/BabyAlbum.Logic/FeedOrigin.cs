namespace BabyAlbum.Logic;

/// <summary>피드에 들어오기 직전 앨범 화면. 직접 열면 달력입니다.</summary>
public static class FeedOrigin
{
    public const string Calendar = "calendar";
    public const string Grid = "grid";

    public static string Remember(string? current, string? previousPath)
    {
        var path = previousPath ?? "";
        if (path is "/" or "") return Calendar;
        if (path == "/grid") return Grid;
        return current is Calendar or Grid ? current : Calendar;
    }

    public static string BackTarget(string? origin) => origin == Grid ? "/grid" : "/";
}
