using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class PhotoAccessTests
{
    [Fact]
    public void AdminCanDeleteAnyPhoto()
    {
        Assert.True(PhotoAccess.CanDelete(true, "admin", "관리자", "other", "아빠"));
        Assert.True(PhotoAccess.CanDelete(true, "admin", "관리자", null, null));
    }

    [Fact]
    public void AMemberCanDeleteTheirOwnPhotoByNameOrId()
    {
        Assert.True(PhotoAccess.CanDelete(false, "mom", "이솔맘", "mom", "아빠"));
        Assert.True(PhotoAccess.CanDelete(false, "someone", "  이솔맘  ", "other", "이솔맘"));
        Assert.True(PhotoAccess.CanDelete(false, "mom", "이솔맘", null, "이솔맘"));
    }

    [Fact]
    public void AMemberCannotDeleteSomeoneElsesPhoto()
    {
        Assert.False(PhotoAccess.CanDelete(false, "mom", "이솔맘", "dad", "아빠"));
        Assert.False(PhotoAccess.CanDelete(false, "mom", "이솔맘", null, "  아빠 "));
        Assert.False(PhotoAccess.CanDelete(false, "", "", null, "아빠"));
    }
}
