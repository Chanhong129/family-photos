using System.Globalization;
using BabyAlbum;
using BabyAlbum.Services;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.JSInterop;

var culture = CultureInfo.GetCultureInfo("ko-KR");
CultureInfo.DefaultThreadCurrentCulture = culture;
CultureInfo.DefaultThreadCurrentUICulture = culture;

var builder = WebAssemblyHostBuilder.CreateDefault(args);
builder.RootComponents.Add<App>("#app");
builder.RootComponents.Add<HeadOutlet>("head::after");

var apiBase = builder.Configuration["ApiBaseUrl"];
if (string.IsNullOrWhiteSpace(apiBase)) apiBase = builder.HostEnvironment.BaseAddress;
if (!apiBase.EndsWith('/')) apiBase += "/";

builder.Services.AddSingleton<LocalSettings>();
builder.Services.AddSingleton<ViewerState>();
builder.Services.AddSingleton<IExternalSignIn, GoogleSignInPlaceholder>();
builder.Services.AddTransient<FamilyCodeHandler>();
builder.Services.AddHttpClient("api", client => client.BaseAddress = new Uri(apiBase))
    .AddHttpMessageHandler<FamilyCodeHandler>();
builder.Services.AddSingleton(sp =>
{
    var factory = sp.GetRequiredService<IHttpClientFactory>();
    var client = factory.CreateClient("api");
    return new PhotoApi(client, sp.GetRequiredService<LocalSettings>(), sp.GetRequiredService<IJSRuntime>());
});
builder.Services.AddSingleton<ImageCache>();
builder.Services.AddSingleton<UploadHub>();

var host = builder.Build();
var settings = host.Services.GetRequiredService<LocalSettings>();
settings.ApiBase = apiBase;
var js = host.Services.GetRequiredService<IJSRuntime>();
var session = host.Services.GetRequiredService<PhotoApi>();

try
{
    var boot = await js.InvokeAsync<BootInfo>("babyAlbum.readBoot");
    settings.ApplyBoot(boot ?? new BootInfo());
    await js.InvokeVoidAsync("babyAlbum.applyTheme", settings.Theme);
    var config = await session.GetConfigAsync();
    settings.ApplyConfig(config);
    if (settings.AccessCodeRequired && settings.AccessCode.Length > 0)
    {
        var ok = await session.ProbeAsync();
        settings.SetUnlocked(ok);
        if (!ok) await js.InvokeVoidAsync("babyAlbum.forgetCode");
    }
    if (settings.Unlocked)
    {
        try { await session.TouchDeviceAsync(); }
        catch (Exception) { }
    }
}
catch (Exception)
{
    settings.SetConfigError("앨범 서버에 연결하지 못했어요. 로컬이라면 wrangler가 켜져 있는지 확인해 주세요.");
}

await host.RunAsync();
