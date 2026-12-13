using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class DeletePickTests
{
    [Fact]
    public void OnlyDeletablePhotosCanBeSelected()
    {
        var selected = DeletePick.Toggle([], "mine", allowed: true);
        Assert.Equal(new[] { "mine" }, selected);
        selected = DeletePick.Toggle(selected, "other", allowed: false);
        Assert.Equal(new[] { "mine" }, selected);
        selected = DeletePick.Toggle(selected, "mine", allowed: true);
        Assert.Empty(selected);
    }

    [Fact]
    public void ConfirmRequiresAtLeastOnePhoto()
    {
        Assert.False(DeletePick.CanCommit(0));
        Assert.True(DeletePick.CanCommit(2));
        Assert.False(PhotoAccess.CanDelete(false, "mom", "이솔맘", "dad", "아빠"));
        Assert.True(PhotoAccess.CanDelete(true, "admin", "관리자", "dad", "아빠"));
    }
}
