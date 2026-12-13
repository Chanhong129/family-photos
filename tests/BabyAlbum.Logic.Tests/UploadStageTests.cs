using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class UploadStageTests
{
    [Fact]
    public void ChoosingFilesDoesNotSendAnUpload()
    {
        Assert.False(UploadStage.ShouldSend(pressedUpload: false, stagedCount: 3));
        Assert.False(UploadStage.ShouldSend(pressedUpload: false, stagedCount: 0));
    }

    [Fact]
    public void TheUploadButtonSendsOnlyWhenSomethingIsStaged()
    {
        Assert.True(UploadStage.ShouldSend(pressedUpload: true, stagedCount: 2));
        Assert.False(UploadStage.ShouldSend(pressedUpload: true, stagedCount: 0));
    }
}
