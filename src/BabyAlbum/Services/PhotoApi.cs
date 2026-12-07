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

    public async Task<DeviceMe> TouchDeviceAsync()
    {
        var response = await _http.PostAsJsonAsync("api/devices/touch", new { nickname = _settings.UploaderName });
        var me = await ReadAsync<DeviceMe>(response);
        _settings.ApplyMe(me);
        return me;
    }

    public async Task<DeviceMe> GetMeAsync()
    {
        var response = await _http.GetAsync("api/devices/me");
        var me = await ReadAsync<DeviceMe>(response);
        _settings.ApplyMe(me);
        return me;
    }

    public async Task ClaimAdminAsync(string code)
    {
        var response = await _http.PostAsJsonAsync("api/admin/claim", new { code });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "관리자가 되지 못했어요.");
        _settings.ApplyMe(new DeviceMe { IsAdmin = true, AdminEnabled = true });
    }

    public async Task LeaveAdminAsync()
    {
        var response = await _http.PostAsync("api/admin/leave", new StringContent(""));
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "관리자 모드를 끄지 못했어요.");
        _settings.ApplyMe(new DeviceMe { IsAdmin = false, AdminEnabled = _settings.AdminEnabled });
    }

    public async Task<DeviceList> ListDevicesAsync()
    {
        var response = await _http.GetAsync("api/admin/devices");
        return await ReadAsync<DeviceList>(response);
    }

    public async Task UpdateDeviceAsync(string id, bool? isAdmin, bool? revoked)
    {
        var response = await _http.PatchAsJsonAsync($"api/admin/devices/{id}", new { isAdmin, revoked });
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기기를 바꾸지 못했어요.");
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
        var response = await _http.PatchAsJsonAsync($"api/photos/{id}", new { memo, editorName = _settings.UploaderName });
        if (!response.IsSuccessStatusCode)
        {
            if (response.StatusCode == HttpStatusCode.Unauthorized) _settings.MarkLocked();
            throw new ApiException(await ErrorMessage(response) ?? "메모를 고치지 못했어요.");
        }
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

    public async Task SaveMilestoneAsync(MilestoneDto item, bool create)
    {
        var payload = new { title = item.Title, happenedOn = item.HappenedOn, memo = item.Memo, photoId = item.PhotoId };
        var response = create
            ? await _http.PostAsJsonAsync("api/milestones", payload)
            : await _http.PatchAsJsonAsync($"api/milestones/{item.Id}", payload);
        if (!response.IsSuccessStatusCode) throw new ApiException(await ErrorMessage(response) ?? "기록을 저장하지 못했어요.");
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
