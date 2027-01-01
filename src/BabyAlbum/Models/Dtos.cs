namespace BabyAlbum.Models;

public sealed class AppConfig
{
    public bool AccessCodeRequired { get; set; } = true;
    public bool GoogleLoginEnabled { get; set; }
    public long StorageLimitBytes { get; set; }
    public string BirthDate { get; set; } = "2026-08-14";
    public string AppName { get; set; } = "이솔 이야기";
    public bool AdminEnabled { get; set; }
}

public sealed class PhotoDto
{
    public string Id { get; set; } = "";
    public string MediaKind { get; set; } = "photo";
    public string UploaderName { get; set; } = "";
    public string UploadedAt { get; set; } = "";
    public string? TakenAt { get; set; }
    public string TakenDate { get; set; } = "";
    public string? Memo { get; set; }
    public int? Width { get; set; }
    public int? Height { get; set; }
    public int LikeCount { get; set; }
    public int CommentCount { get; set; }
    public bool LikedByMe { get; set; }
    public bool HasOriginal { get; set; }
    public bool DisplayPruned { get; set; }
    public bool HasDisplay { get; set; }
    public bool HasThumb { get; set; }
    public string? BatchId { get; set; }
    public string? MemberId { get; set; }
    public int? SortOrder { get; set; }
}

public sealed class PhotoPage
{
    public List<PhotoDto> Items { get; set; } = [];
    public string? NextCursor { get; set; }
}

public sealed class CalendarPhotoDto
{
    public string Id { get; set; } = "";
    public string? MemberId { get; set; }
    public string UploaderName { get; set; } = "";
    public string? TakenAt { get; set; }
    public string? BatchId { get; set; }
    public int? SortOrder { get; set; }
}

public sealed class CalendarDayDto
{
    public string Date { get; set; } = "";
    public int Count { get; set; }
    public string? ThumbPhotoId { get; set; }
    public List<CalendarPhotoDto> Photos { get; set; } = [];
}

public sealed class CalendarMonthDto
{
    public string Month { get; set; } = "";
    public List<CalendarDayDto> Days { get; set; } = [];
}

public sealed class AvatarDto
{
    public string Name { get; set; } = "";
    public string Icon { get; set; } = "";
    public string Color { get; set; } = "";
}

public sealed class AvatarPage
{
    public List<AvatarDto> Items { get; set; } = [];
}

public sealed class PhotoEditResult
{
    public string? Memo { get; set; }
    public string TakenDate { get; set; } = "";
    public string? TakenAt { get; set; }
    public string? BatchId { get; set; }
    public int? Width { get; set; }
    public int? Height { get; set; }
}

public sealed class CommentDto
{
    public string Id { get; set; } = "";
    public string PhotoId { get; set; } = "";
    public string AuthorName { get; set; } = "";
    public string Body { get; set; } = "";
    public string CreatedAt { get; set; } = "";
    public string? MemberId { get; set; }
}

public sealed class MemberRef
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
}

public sealed class LoginResult
{
    public string Token { get; set; } = "";
    public MemberRef Member { get; set; } = new();
    public bool Admin { get; set; }
}

public sealed class CodePreview
{
    public bool Admin { get; set; }
    public List<string> Members { get; set; } = [];
}

public sealed class SessionState
{
    public MemberRef Member { get; set; } = new();
    public bool Admin { get; set; }
}

public sealed class MemberInfo
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string LastSeenAt { get; set; } = "";
    public int SessionCount { get; set; }
    public bool Self { get; set; }
}

public sealed class MemberList
{
    public List<MemberInfo> Items { get; set; } = [];
}

public sealed class DeviceInfo
{
    public string Id { get; set; } = "";
    public string MemberId { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string FirstSeenAt { get; set; } = "";
    public string LastSeenAt { get; set; } = "";
    public string Location { get; set; } = "";
    public List<DeviceLocationDto> Locations { get; set; } = [];
    public int SessionCount { get; set; }
    public int MovableRecords { get; set; }
    public bool Self { get; set; }
}

public sealed class DeviceLocationDto
{
    public string Label { get; set; } = "";
    public string At { get; set; } = "";
}

public sealed class MemberDevicePage
{
    public MemberRef Member { get; set; } = new();
    public List<DeviceInfo> Devices { get; set; } = [];
    public List<MemberSessionDto> Sessions { get; set; } = [];
}

public sealed class MemberSessionDto
{
    public string DeviceId { get; set; } = "";
    public bool Admin { get; set; }
    public string CreatedAt { get; set; } = "";
    public string LastSeenAt { get; set; } = "";
    public bool Self { get; set; }
}

public sealed class DeviceLogoutResult
{
    public bool Ok { get; set; }
    public string DeviceId { get; set; } = "";
    public int Revoked { get; set; }
    public bool Self { get; set; }
}

public sealed class DeviceList
{
    public List<DeviceInfo> Items { get; set; } = [];
}

public sealed class DeviceRenameResult
{
    public bool Ok { get; set; }
    public string DeviceId { get; set; } = "";
    public MemberRef From { get; set; } = new();
    public MemberRef Member { get; set; } = new();
    public bool MovedRecords { get; set; }
    public bool PastRecordsNeedDeviceId { get; set; }
}

public sealed class CommentPage
{
    public List<CommentDto> Items { get; set; } = [];
}

public sealed class LikeResult
{
    public bool Liked { get; set; }
    public int LikeCount { get; set; }
}

public sealed class StorageInfo
{
    public long DisplayBytes { get; set; }
    public long ActiveDisplayBytes { get; set; }
    public long ThumbBytes { get; set; }
    public long OriginalBytes { get; set; }
    public long LimitBytes { get; set; }
    public int PrunedCount { get; set; }
    public int PhotoCount { get; set; }
    public int PrunedJustNow { get; set; }
}

public sealed class LogItem
{
    public string Id { get; set; } = "";
    public string? PhotoId { get; set; }
    public string UploaderName { get; set; } = "";
    public string Action { get; set; } = "";
    public string? Detail { get; set; }
    public string CreatedAt { get; set; } = "";
    public bool HasThumb { get; set; }
    public string? TakenDate { get; set; }
}

public sealed class LogPage
{
    public List<LogItem> Items { get; set; } = [];
    public string? NextCursor { get; set; }
}

public sealed class FamilyProfile
{
    public string BirthDate { get; set; } = "2026-08-14";
    public string ChildName { get; set; } = "딸";
}

public sealed class GrowthEntry
{
    public string Id { get; set; } = "";
    public string MeasuredOn { get; set; } = "";
    public double? HeightCm { get; set; }
    public double? WeightKg { get; set; }
    public double? HeadCm { get; set; }
    public string? Memo { get; set; }
}

public sealed class GrowthPage
{
    public List<GrowthEntry> Items { get; set; } = [];
}

public sealed class MilestoneDto
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string HappenedOn { get; set; } = "";
    public string? Memo { get; set; }
    public string? PhotoId { get; set; }
    public string? MediaKind { get; set; }
    public string? MediaContentType { get; set; }
    public bool HasMedia { get; set; }
    public int LikeCount { get; set; }
    public int CommentCount { get; set; }
    public bool LikedByMe { get; set; }
}

public sealed class MilestoneComment
{
    public string Id { get; set; } = "";
    public string AuthorName { get; set; } = "";
    public string Body { get; set; } = "";
    public string CreatedAt { get; set; } = "";
}

public sealed class MilestoneCommentPage
{
    public List<MilestoneComment> Items { get; set; } = [];
}

public sealed class MilestonePage
{
    public List<MilestoneDto> Items { get; set; } = [];
}

public sealed class WhoTable
{
    public int[] Months { get; set; } = [];
    public WhoSeries Height { get; set; } = new();
    public WhoSeries Weight { get; set; } = new();
    public WhoSeries Head { get; set; } = new();
}

public sealed class WhoSeries
{
    public double[] P3 { get; set; } = [];
    public double[] P50 { get; set; } = [];
    public double[] P97 { get; set; } = [];
}

public sealed class ApiError
{
    public string? Error { get; set; }
}

public sealed class ApiException : Exception
{
    public ApiException(string message) : base(message) { }
}
