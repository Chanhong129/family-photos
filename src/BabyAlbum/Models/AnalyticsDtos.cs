namespace BabyAlbum.Models;

public sealed class AnalyticsUnreadDto
{
    public int Count { get; set; }
}

public sealed class AnalyticsDto
{
    public string Range { get; set; } = "28d";
    public AnalyticsSummaryDto Summary { get; set; } = new();
    public List<AnalyticsPointDto> Series { get; set; } = [];
    public List<AnalyticsActivityDto> Activity { get; set; } = [];
    public List<AnalyticsContentDto> TopContent { get; set; } = [];
    public List<AnalyticsMemberDto> Audience { get; set; } = [];
}

public sealed class AnalyticsSummaryDto
{
    public int Views { get; set; }
    public int Likes { get; set; }
    public int Comments { get; set; }
    public int Uploads { get; set; }
    public int ActiveMembers { get; set; }
    public AnalyticsDeltaDto? Delta { get; set; }
}

public sealed class AnalyticsDeltaDto
{
    public int Views { get; set; }
    public int Likes { get; set; }
    public int Comments { get; set; }
    public int Uploads { get; set; }
    public int ActiveMembers { get; set; }
}

public sealed class AnalyticsPointDto
{
    public string Date { get; set; } = "";
    public int Views { get; set; }
    public int Likes { get; set; }
    public int Comments { get; set; }
    public int Uploads { get; set; }
}

public sealed class AnalyticsActivityDto
{
    public string Kind { get; set; } = "";
    public string Target { get; set; } = "";
    public string TargetId { get; set; } = "";
    public string ActorName { get; set; } = "";
    public string? MemberId { get; set; }
    public string? Body { get; set; }
    public string At { get; set; } = "";
    public string? TakenDate { get; set; }
    public string? Title { get; set; }
    public string? ThumbPhotoId { get; set; }
    public bool HasThumb { get; set; }
    public bool IsNew { get; set; }
}

public sealed class AnalyticsContentDto
{
    public string Kind { get; set; } = "";
    public string Id { get; set; } = "";
    public int Views { get; set; }
    public int Likes { get; set; }
    public int Comments { get; set; }
    public string? LatestActivityAt { get; set; }
    public string? TakenDate { get; set; }
    public string? Title { get; set; }
    public string? ThumbPhotoId { get; set; }
    public bool HasThumb { get; set; }
}

public sealed class AnalyticsMemberDto
{
    public string MemberId { get; set; } = "";
    public string Name { get; set; } = "";
    public string? LastSeenAt { get; set; }
    public int Views { get; set; }
    public int Likes { get; set; }
    public int Comments { get; set; }
    public int Uploads { get; set; }
}
