using System.Net;
using System.Net.Http.Json;
using BabyAlbum.Models;
using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed record FetchedFile(byte[] Bytes, string ContentType);

public sealed class PhotoApi
{
    private readonly HttpClient _http;
    private readonly LocalSettings _settings;
    private readonly IJSRuntime _js;

    public PhotoApi(HttpClient http, LocalSettings settings, IJSRuntime js)
    {
        _http = http;
        _settings = settings;
        _js = js;
    }

    public async Task<AppConfig> GetConfigAsync()
    {
        var response = await _http.GetAsync("api/auth/config");
        return await ReadAsync<AppConfig>(response);
    }

    public async Task<(bool Ok, string? Error)> VerifyAsync(string code)
    {
        var response = await _http.PostAsJsonAsync("api/auth/verify", new { code });
        if (response.IsSuccessStatusCode) return (true, null);
        return (false, await ErrorMessage(response) ?? "암호가 맞지 않아요.");
    }

    public async Task<bool> ProbeAsync()
    {
        var response = await _http.GetAsync("api/photos?limit=1");
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            _settings.MarkLocked();
            return false;
        }
        if (!response.IsSuccessStatusCode)
            throw new ApiException(await ErrorMessage(response) ?? "앨범을 확인하지 못했어요.");
        return true;
    }

    public async Task<PhotoPage> ListAsync(string? date, string? cursor, int limit, string order = "desc", string sort = "taken")
    {
        var parts = new List<string> { $"limit={limit}", $"order={Uri.EscapeDataString(order)}", $"sort={Uri.EscapeDataString(sort)}" };
        if (!string.IsNullOrEmpty(date)) parts.Add($"date={Uri.EscapeDataString(date)}");
        if (!string.IsNullOrEmpty(cursor)) parts.Add($"cursor={Uri.EscapeDataString(cursor)}");
        if (!string.IsNullOrWhiteSpace(_settings.UploaderName))
            parts.Add($"liker={Uri.EscapeDataString(_settings.UploaderName)}");
        var response = await _http.GetAsync("api/photos?" + string.Join('&', parts));
        return await ReadAsync<PhotoPage>(response);
    }

    public async Task<CalendarMonthDto> GetMonthAsync(int year, int month)
    {
        var key = $"{year:0000}-{month:00}";
        var response = await _http.GetAsync($"api/calendar?month={key}");
        return await ReadAsync<CalendarMonthDto>(response);
    }

    public async Task<PhotoDto> GetPhotoAsync(string id)
    {
        var response = await _http.GetAsync($"api/photos/{id}?liker={Uri.EscapeDataString(_settings.UploaderName)}");
        return await ReadAsync<PhotoDto>(response);
    }

    public async Task RecordViewAsync(string id)
    {
        try
        {
            await _http.PostAsync($"api/photos/{id}/view", null);
        }
        catch (HttpRequestException) { }
    }

    public async Task<AnalyticsUnreadDto> GetAnalyticsUnreadAsync(string? since)
    {
        var query = string.IsNullOrWhiteSpace(since) ? "" : $"?since={Uri.EscapeDataString(since)}";
        var response = await _http.GetAsync($"api/analytics/unread{query}");
        return await ReadAsync<AnalyticsUnreadDto>(response);
    }

    public async Task<AnalyticsDto> GetAnalyticsAsync(string range, string? since)
    {
        var query = $"?range={Uri.EscapeDataString(range)}";
        if (!string.IsNullOrWhiteSpace(since)) query += $"&since={Uri.EscapeDataString(since)}";
        var response = await _http.GetAsync($"api/analytics{query}");
        return await ReadAsync<AnalyticsDto>(response);
    }

    public async Task<LikeResult> ToggleLikeAsync(string id)
    {
        var response = await _http.PostAsJsonAsync($"api/photos/{id}/likes", new { likerName = _settings.UploaderName });
        return await ReadAsync<LikeResult>(response);
    }

    public async Task<CommentPage> GetCommentsAsync(string id)
    {
        var response = await _http.GetAsync($"api/photos/{id}/comments");
        return await ReadAsync<CommentPage>(response);
    }

    public async Task<CommentDto> AddCommentAsync(string id, string body)
    {
        var response = await _http.PostAsJsonAsync($"api/photos/{id}/comments", new
        {
            authorName = _settings.UploaderName,
            body,
        });
        return await ReadAsync<CommentDto>(response);
    }

    public async Task UpdateCommentAsync(string photoId, string commentId, string body)
    {
        var response = await _http.PatchAsJsonAsync($"api/photos/{photoId}/comments/{commentId}", new { body });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "댓글을 고치지 못했어요.");
    }

    public async Task DeleteCommentAsync(string photoId, string commentId)
    {
        var response = await _http.DeleteAsync($"api/photos/{photoId}/comments/{commentId}");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "댓글을 지우지 못했어요.");
    }

    public async Task<CodePreview> PreviewCodeAsync(string code)
    {
        var response = await _http.PostAsJsonAsync("api/auth/preview", new { code });
        return await ReadAsync<CodePreview>(response);
    }

    public async Task<LoginResult> LoginAsync(string code, string name, bool apply = true)
    {
        var response = await _http.PostAsJsonAsync("api/auth/login", new { code, name });
        var result = await ReadAsync<LoginResult>(response);
        if (!apply) return result;
        _settings.RememberSession(result.Token);
        _settings.ApplySession(new SessionState { Member = result.Member, Admin = result.Admin });
        return result;
    }

    public async Task<SessionState> GetSessionAsync()
    {
        var response = await _http.GetAsync("api/auth/session");
        var state = await ReadAsync<SessionState>(response);
        _settings.ApplySession(state);
        try { await _js.InvokeVoidAsync("babyAlbum.saveName", state.Member.Name); }
        catch (JSException) { }
        return state;
    }

    public async Task LogoutAsync()
    {
        try
        {
            var response = await _http.PostAsync("api/auth/logout", new StringContent(""));
            if (!response.IsSuccessStatusCode && response.StatusCode != HttpStatusCode.Unauthorized)
                throw new ApiException(await ErrorMessage(response) ?? "로그아웃하지 못했어요.");
        }
        finally
        {
            _settings.ClearSession();
        }
    }

    public async Task<MemberList> ListMembersAsync()
    {
        var response = await _http.GetAsync("api/admin/members");
        return await ReadAsync<MemberList>(response);
    }

    public async Task RenameMemberAsync(string id, string name)
    {
        var response = await _http.PatchAsJsonAsync($"api/admin/members/{id}", new { name });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "이름을 바꾸지 못했어요.");
    }

    public async Task MergeMemberAsync(string id, string intoId)
    {
        var response = await _http.PatchAsJsonAsync($"api/admin/members/{id}", new { mergeInto = intoId });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "구성원을 합치지 못했어요.");
    }

    public async Task DeleteMemberAsync(string id)
    {
        var response = await _http.DeleteAsync($"api/admin/members/{id}");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "구성원을 지우지 못했어요.");
    }

    public async Task RevokeSessionsAsync(string id)
    {
        var response = await _http.DeleteAsync($"api/admin/members/{id}/sessions");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "세션을 끊지 못했어요.");
    }

    public async Task<DeviceList> ListDevicesAsync()
    {
        var response = await _http.GetAsync("api/admin/devices");
        return await ReadAsync<DeviceList>(response);
    }

    public async Task<DeviceRenameResult> RenameDeviceAsync(string id, string name, bool moveRecords)
    {
        var response = await _http.PatchAsJsonAsync($"api/admin/devices/{id}", new { name, moveRecords });
        return await ReadAsync<DeviceRenameResult>(response);
    }

    public async Task<MemberDevicePage> GetMemberDevicesAsync(string id)
    {
        var response = await _http.GetAsync($"api/admin/members/{id}");
        return await ReadAsync<MemberDevicePage>(response);
    }

    public async Task<DeviceLogoutResult> LogoutDeviceAsync(string id)
    {
        var response = await _http.DeleteAsync($"api/admin/devices/{id}/sessions");
        return await ReadAsync<DeviceLogoutResult>(response);
    }

    public async Task<StorageInfo> GetStorageAsync()
    {
        var response = await _http.GetAsync("api/storage");
        return await ReadAsync<StorageInfo>(response);
    }

    public async Task<StorageInfo> PruneAsync()
    {
        var response = await _http.PostAsync("api/storage", new StringContent(""));
        return await ReadAsync<StorageInfo>(response);
    }

    public async Task<LogPage> GetLogAsync(string? cursor)
    {
        var url = cursor is null ? "api/log?limit=40" : $"api/log?limit=40&cursor={Uri.EscapeDataString(cursor)}";
        var response = await _http.GetAsync(url);
        return await ReadAsync<LogPage>(response);
    }

    public async Task UpdateMemoAsync(string id, string memo)
    {
        await UpdatePhotoAsync(id, memo, null, null, null);
    }

    public async Task ReorderAsync(IReadOnlyList<string> ids)
    {
        var response = await _http.PostAsJsonAsync("api/photos/reorder", new { ids });
        if (!response.IsSuccessStatusCode)
            throw new ApiException(await ErrorMessage(response) ?? "순서를 저장하지 못했어요.");
    }

    public async Task<PhotoEditResult> UpdatePhotoAsync(string id, string memo, string? takenDate, int? width, int? height)
    {
        var response = await _http.PatchAsJsonAsync($"api/photos/{id}", new { memo, takenDate, width, height, editorName = _settings.UploaderName });
        if (!response.IsSuccessStatusCode)
        {
            if (response.StatusCode == HttpStatusCode.Unauthorized) _settings.MarkLocked();
            throw new ApiException(await ErrorMessage(response) ?? "사진을 고치지 못했어요.");
        }
        return await response.Content.ReadFromJsonAsync<PhotoEditResult>() ?? new PhotoEditResult();
    }

    public async Task<AvatarPage> GetAvatarsAsync()
    {
        var response = await _http.GetAsync("api/avatars");
        return await ReadAsync<AvatarPage>(response);
    }

    public async Task<AvatarDto> SaveAvatarAsync(string icon, string color)
    {
        var response = await _http.PutAsJsonAsync("api/avatars", new { icon, color });
        return await ReadAsync<AvatarDto>(response);
    }

    public async Task<string> ShareAsync(PhotoDto photo)
    {
        var file = await GetFileAsync(photo.Id, "display") ?? await GetFileAsync(photo.Id, "thumb");
        if (file is null) throw new ApiException("나눌 파일이 없어요.");
        var name = $"이솔-{photo.TakenDate}.{Formatting.Ext(file.ContentType)}";
        var title = string.IsNullOrWhiteSpace(photo.Memo) ? $"{photo.UploaderName}의 사진" : photo.Memo!;
        return await _js.InvokeAsync<string>("babyAlbum.sharePhoto", file.Bytes, file.ContentType, name, title, "");
    }

    public async Task<FamilyProfile> GetFamilyAsync()
    {
        var response = await _http.GetAsync("api/family");
        return await ReadAsync<FamilyProfile>(response);
    }

    public async Task<FamilyProfile> SaveFamilyAsync(string birthDate, string childName)
    {
        var response = await _http.PutAsJsonAsync("api/family", new { birthDate, childName });
        return await ReadAsync<FamilyProfile>(response);
    }

    public async Task<GrowthPage> GetGrowthAsync()
    {
        var response = await _http.GetAsync("api/growth");
        return await ReadAsync<GrowthPage>(response);
    }

    public async Task SaveGrowthAsync(GrowthEntry entry, bool create)
    {
        var payload = new { measuredOn = entry.MeasuredOn, heightCm = entry.HeightCm, weightKg = entry.WeightKg, headCm = entry.HeadCm, memo = entry.Memo };
        var response = create
            ? await _http.PostAsJsonAsync("api/growth", payload)
            : await _http.PatchAsJsonAsync($"api/growth/{entry.Id}", payload);
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기록을 저장하지 못했어요.");
    }

    public async Task DeleteGrowthAsync(string id)
    {
        var response = await _http.DeleteAsync($"api/growth/{id}");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기록을 지우지 못했어요.");
    }

    public async Task<MilestonePage> GetMilestonesAsync(string? from = null, string? to = null)
    {
        var url = "api/milestones";
        if (from is not null) url += $"?from={from}&to={to}";
        var response = await _http.GetAsync(url);
        return await ReadAsync<MilestonePage>(response);
    }

    public async Task<string> CreateMilestoneAsync(MilestoneDto item)
    {
        var payload = new { title = item.Title, happenedOn = item.HappenedOn, memo = item.Memo, photoId = item.PhotoId, mediaKind = item.MediaKind };
        var response = await _http.PostAsJsonAsync("api/milestones", payload);
        var created = await ReadAsync<MilestoneDto>(response);
        return created.Id;
    }

    public async Task SaveMilestoneAsync(MilestoneDto item, bool create, bool clearMedia = false)
    {
        if (create)
        {
            item.Id = await CreateMilestoneAsync(item);
            return;
        }
        var payload = new { title = item.Title, happenedOn = item.HappenedOn, memo = item.Memo, photoId = item.PhotoId, mediaKind = item.MediaKind, clearMedia };
        var response = await _http.PatchAsJsonAsync($"api/milestones/{item.Id}", payload);
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기록을 저장하지 못했어요.");
    }

    public async Task<LikeResult> ToggleMilestoneLikeAsync(string id)
    {
        var response = await _http.PostAsync($"api/milestones/{id}/likes", new StringContent(""));
        return await ReadAsync<LikeResult>(response);
    }

    public async Task<MilestoneCommentPage> GetMilestoneCommentsAsync(string id)
    {
        var response = await _http.GetAsync($"api/milestones/{id}/comments");
        return await ReadAsync<MilestoneCommentPage>(response);
    }

    public async Task AddMilestoneCommentAsync(string id, string body)
    {
        var response = await _http.PostAsJsonAsync($"api/milestones/{id}/comments", new { body });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "댓글을 남기지 못했어요.");
    }

    public async Task DeleteMilestoneCommentAsync(string id, string commentId)
    {
        var response = await _http.DeleteAsync($"api/milestones/{id}/comments?comment={Uri.EscapeDataString(commentId)}");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "댓글을 지우지 못했어요.");
    }

    public async Task<FetchedFile?> GetMilestoneFileAsync(string id, string variant)
    {
        var response = await _http.GetAsync($"api/milestones/{id}/file?variant={Uri.EscapeDataString(variant)}");
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "파일을 불러오지 못했어요.");
        var bytes = await response.Content.ReadAsByteArrayAsync();
        var type = response.Content.Headers.ContentType?.MediaType ?? "application/octet-stream";
        return new FetchedFile(bytes, type);
    }

    public async Task DeleteMilestoneAsync(string id)
    {
        var response = await _http.DeleteAsync($"api/milestones/{id}");
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기록을 지우지 못했어요.");
    }

    public async Task DeleteAsync(string id)
    {
        var by = Uri.EscapeDataString(string.IsNullOrWhiteSpace(_settings.UploaderName) ? "가족" : _settings.UploaderName);
        var response = await _http.DeleteAsync($"api/photos/{id}?by={by}");
        if (response.IsSuccessStatusCode) return;
        if (response.StatusCode == HttpStatusCode.Unauthorized) _settings.MarkLocked();
        throw new ApiException(await ErrorMessage(response) ?? "사진을 지우지 못했어요.");
    }

    public async Task<FetchedFile?> GetFileAsync(string id, string variant)
    {
        var response = await _http.GetAsync($"api/photos/{id}/file?variant={Uri.EscapeDataString(variant)}");
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            _settings.MarkLocked();
            throw new ApiException("가족 암호가 필요해요.");
        }
        if (!response.IsSuccessStatusCode)
            throw new ApiException("사진을 불러오지 못했어요.");
        var bytes = await response.Content.ReadAsByteArrayAsync();
        var type = response.Content.Headers.ContentType?.MediaType ?? "image/jpeg";
        return new FetchedFile(bytes, type);
    }

    public async Task DownloadAsync(PhotoDto photo)
    {
        var variant = photo.HasOriginal ? "original" : "display";
        var file = await GetFileAsync(photo.Id, variant) ?? await GetFileAsync(photo.Id, "thumb");
        if (file is null) throw new ApiException("받을 파일이 없어요.");
        var name = $"아기-{photo.TakenDate}.{Formatting.Ext(file.ContentType)}";
        await _js.InvokeVoidAsync("babyAlbum.saveBytes", file.Bytes, name, file.ContentType);
    }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response) where T : class
    {
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            _settings.MarkLocked();
            throw new ApiException(await ErrorMessage(response) ?? "가족 암호가 필요해요.");
        }
        if (!response.IsSuccessStatusCode)
            throw new ApiException(await ErrorMessage(response) ?? "요청이 실패했어요.");
        return await response.Content.ReadFromJsonAsync<T>() ?? throw new ApiException("응답이 비어 있어요.");
    }

    private static async Task<string?> ErrorMessage(HttpResponseMessage response)
    {
        try
        {
            var error = await response.Content.ReadFromJsonAsync<ApiError>();
            return string.IsNullOrWhiteSpace(error?.Error) ? null : error!.Error;
        }
        catch
        {
            return null;
        }
    }
}
