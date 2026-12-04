
/* =========================================
   1. Supabase 연결 설정
========================================= */

const MY_SUPABASE_URL =
    "https://tdczrdhayrbepypdmcdo.supabase.co";

/*
   기존 script.js에 있는 Supabase publishable key를
   그대로 복사해서 아래 따옴표 안에 넣어주세요.
*/
const MY_SUPABASE_KEY = "sb_publishable_64ai58T_MxHTxd7_5icRJA_h75M4Cmf";

const mySupabase = window.supabase.createClient(
    MY_SUPABASE_URL,
    MY_SUPABASE_KEY
);

/* =========================================
   2. 공통 변수
========================================= */

let myCurrentUser = null;
let myCurrentNickname = "";

let myPosts = [];
let myComments = [];
let myLikedPosts = [];

/* =========================================
   3. HTML 특수문자 처리
========================================= */

function myEscapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];
    });
}

/* =========================================
   4. 날짜 표시
========================================= */

function myFormatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (isNaN(date.getTime())) return "";

    return date.toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
}

/* =========================================
   5. 화면 메시지 출력
========================================= */

function showMyMessage(elementId, message, isError = false) {
    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error", isError);
}

/* =========================================
   6. 현재 로그인 정보 확인
========================================= */

async function checkMyLogin() {
    const { data, error } = await mySupabase.auth.getSession();

    if (error) {
        throw error;
    }

    myCurrentUser = data.session?.user || null;

    if (!myCurrentUser) {
        alert("마이페이지는 로그인 후 이용할 수 있습니다.");
        location.replace("index.html");
        return false;
    }

    return true;
}

/* =========================================
   7. 내 프로필 불러오기
========================================= */

async function loadMyProfile() {
    const emailElement = document.getElementById("mypageEmail");
    const nicknameElement = document.getElementById("mypageNickname");
    const nicknameInput = document.getElementById("mypageNicknameInput");
    const statusElement = document.getElementById("mypageAuthStatus");

    if (emailElement) {
        emailElement.textContent = myCurrentUser.email || "";
    }

    const { data, error } = await mySupabase
        .from("profiles")
        .select("nickname")
        .eq("id", myCurrentUser.id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    const metadataNickname =
        myCurrentUser.user_metadata?.nickname?.trim() || "";

    const emailNickname =
        myCurrentUser.email?.split("@")[0]?.trim() || "";

    myCurrentNickname =
        data?.nickname?.trim() ||
        metadataNickname ||
        emailNickname ||
        "회원";

    if (nicknameElement) {
        nicknameElement.textContent = myCurrentNickname;
    }

    if (nicknameInput) {
        nicknameInput.value = myCurrentNickname;
    }

    if (statusElement) {
        statusElement.textContent =
            `${myCurrentNickname}님 로그인 중`;
    }
}

/* =========================================
   8. 닉네임 변경
========================================= */

function initNicknameForm() {
    const form = document.getElementById("nicknameForm");

    if (!form) return;

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const input = document.getElementById("mypageNicknameInput");

        const newNickname = input.value.trim();

        if (!newNickname) {
            showMyMessage(
                "nicknameMessage",
                "닉네임을 입력해 주세요.",
                true
            );
            return;
        }

        if (newNickname.length > 30) {
            showMyMessage(
                "nicknameMessage",
                "닉네임은 30자 이하로 입력해 주세요.",
                true
            );
            return;
        }

        if (newNickname === myCurrentNickname) {
            showMyMessage(
                "nicknameMessage",
                "기존 닉네임과 동일합니다."
            );
            return;
        }

        const button = document.getElementById("nicknameSaveButton");

        button.disabled = true;
        button.textContent = "저장 중...";

        try {
            /*
               profiles 테이블의 내 닉네임 수정
               id가 이미 있으면 해당 행을 갱신합니다.
            */
            const { error: profileError } = await mySupabase
                .from("profiles")
                .upsert(
                    {
                        id: myCurrentUser.id,
                        nickname: newNickname
                    },
                    {
                        onConflict: "id"
                    }
                );

            if (profileError) throw profileError;

            /*
               Supabase Auth 사용자 메타데이터도 갱신
               다음 로그인에서도 새 닉네임을 기본값으로 사용합니다.
            */
            const { error: authError } = await mySupabase.auth.updateUser({
                data: {
                    nickname: newNickname
                }
            });

            myCurrentNickname = newNickname;

            document.getElementById("mypageNickname").textContent =
                newNickname;

            document.getElementById("mypageAuthStatus").textContent =
                `${newNickname}님 로그인 중`;

            if (authError) {
                console.warn(
                    "Auth 메타데이터 갱신 오류:",
                    authError.message
                );

                showMyMessage(
                    "nicknameMessage",
                    "프로필 닉네임은 저장됐지만 계정 정보 갱신은 실패했습니다. 다시 로그인한 뒤 확인해 주세요.",
                    true
                );

            } else {
                showMyMessage(
                    "nicknameMessage",
                    "닉네임이 변경되었습니다."
                );
            }

        } catch (error) {
            console.error("닉네임 변경 오류:", error);

            showMyMessage(
                "nicknameMessage",
                "닉네임 변경에 실패했습니다: " + error.message,
                true
            );

        } finally {
            button.disabled = false;
            button.textContent = "저장하기";
        }
    });
}

/* =========================================
   9. 내 게시글 불러오기
========================================= */

async function loadMyPosts() {
    const area = document.getElementById("myPostsList");

    try {
        const { data, error } = await mySupabase
            .from("board_posts")
            .select("id, title, category, author, created_at, likes_count")
            .eq("user_id", myCurrentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        myPosts = data || [];

        document.getElementById("myPostCount").textContent =
            myPosts.length;

        if (myPosts.length === 0) {
            area.innerHTML =
                '<p class="empty">아직 작성한 게시글이 없습니다.</p>';
            return;
        }

        area.innerHTML = myPosts.map(post => `
            <article class="mypage-activity-item">

                <div class="mypage-item-main">

                    <a
                        href="read.html?id=${encodeURIComponent(post.id)}"
                        class="mypage-item-title"
                    >
                        ${myEscapeHTML(post.title)}
                    </a>

                    <div class="mypage-item-meta">
                        <span>${myEscapeHTML(post.category || "기타")}</span>
                        <span>${myEscapeHTML(myFormatDate(post.created_at))}</span>
                        <span>♥ ${Number(post.likes_count) || 0}</span>
                    </div>

                </div>

                <a
                    href="read.html?id=${encodeURIComponent(post.id)}"
                    class="button light mypage-view-button"
                >
                    보기
                </a>

            </article>
        `).join("");

    } catch (error) {
        console.error("내 게시글 조회 오류:", error);

        document.getElementById("myPostCount").textContent = "-";

        area.innerHTML = `
            <p class="empty">
                게시글을 불러오지 못했습니다.<br>
                ${myEscapeHTML(error.message)}
            </p>
        `;
    }
}

/* =========================================
   10. 내 댓글 불러오기
========================================= */

async function loadMyComments() {
    const area = document.getElementById("myCommentsList");

    try {
        const { data, error } = await mySupabase
            .from("board_comments")
            .select("id, post_id, parent_id, content, created_at")
            .eq("user_id", myCurrentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        myComments = data || [];

        document.getElementById("myCommentCount").textContent =
            myComments.length;

        if (myComments.length === 0) {
            area.innerHTML =
                '<p class="empty">아직 작성한 댓글이 없습니다.</p>';
            return;
        }

        /*
           댓글에 연결된 게시글 제목 가져오기
           테이블 간 자동 JOIN 관계에 의존하지 않습니다.
        */
        const postIds = [
            ...new Set(myComments.map(comment => comment.post_id))
        ];

        const { data: relatedPosts, error: postError } =
            await mySupabase
                .from("board_posts")
                .select("id, title")
                .in("id", postIds);

        if (postError) throw postError;

        const postMap = new Map(
            (relatedPosts || []).map(post => [
                String(post.id),
                post.title
            ])
        );

        area.innerHTML = myComments.map(comment => {
            const postTitle =
                postMap.get(String(comment.post_id)) ||
                "삭제되었거나 확인할 수 없는 게시글";

            return `
                <article class="mypage-activity-item mypage-comment-item">

                    <div class="mypage-item-main">

                        <a
                            href="read.html?id=${encodeURIComponent(comment.post_id)}"
                            class="mypage-parent-title"
                        >
                            원본 게시글: ${myEscapeHTML(postTitle)}
                        </a>

                        <p class="mypage-comment-content">
                            ${myEscapeHTML(comment.content)}
                        </p>

                        <div class="mypage-item-meta">
                            <span>
                                ${comment.parent_id ? "답글" : "댓글"}
                            </span>
                            <span>
                                ${myEscapeHTML(myFormatDate(comment.created_at))}
                            </span>
                        </div>

                    </div>

                    <a
                        href="read.html?id=${encodeURIComponent(comment.post_id)}"
                        class="button light mypage-view-button"
                    >
                        보기
                    </a>

                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("내 댓글 조회 오류:", error);

        document.getElementById("myCommentCount").textContent = "-";

        area.innerHTML = `
            <p class="empty">
                댓글을 불러오지 못했습니다.<br>
                ${myEscapeHTML(error.message)}
            </p>
        `;
    }
}

/* =========================================
   11. 좋아요한 게시글 불러오기
========================================= */

async function loadMyLikes() {
    const area = document.getElementById("myLikesList");

    try {
        const { data: likeData, error: likeError } =
            await mySupabase
                .from("board_post_likes")
                .select("post_id")
                .eq("user_id", myCurrentUser.id);

        if (likeError) throw likeError;

        const postIds = [
            ...new Set(
                (likeData || []).map(item => item.post_id)
            )
        ];

        if (postIds.length === 0) {
            myLikedPosts = [];

            document.getElementById("myLikeCount").textContent = "0";

            area.innerHTML =
                '<p class="empty">아직 좋아요한 게시글이 없습니다.</p>';

            return;
        }

        const { data: likedPosts, error: postError } =
            await mySupabase
                .from("board_posts")
                .select("id, title, category, author, created_at, likes_count")
                .in("id", postIds)
                .order("created_at", { ascending: false });

        if (postError) throw postError;

        myLikedPosts = likedPosts || [];

        document.getElementById("myLikeCount").textContent =
            myLikedPosts.length;

        if (myLikedPosts.length === 0) {
            area.innerHTML =
                '<p class="empty">좋아요한 게시글이 없습니다.</p>';
            return;
        }

        area.innerHTML = myLikedPosts.map(post => `
            <article class="mypage-activity-item">

                <div class="mypage-item-main">

                    <a
                        href="read.html?id=${encodeURIComponent(post.id)}"
                        class="mypage-item-title"
                    >
                        ${myEscapeHTML(post.title)}
                    </a>

                    <div class="mypage-item-meta">
                        <span>${myEscapeHTML(post.category || "기타")}</span>
                        <span>${myEscapeHTML(post.author)}</span>
                        <span>${myEscapeHTML(myFormatDate(post.created_at))}</span>
                    </div>

                </div>

                <a
                    href="read.html?id=${encodeURIComponent(post.id)}"
                    class="button light mypage-view-button"
                >
                    보기
                </a>

            </article>
        `).join("");

    } catch (error) {
        console.error("좋아요 목록 조회 오류:", error);

        document.getElementById("myLikeCount").textContent = "-";

        area.innerHTML = `
            <p class="empty">
                좋아요 목록을 불러오지 못했습니다.<br>
                ${myEscapeHTML(error.message)}
            </p>
        `;
    }
}

/* =========================================
   12. 로그아웃
========================================= */

function initMyLogout() {
    const button = document.getElementById("mypageLogoutButton");

    if (!button) return;

    button.addEventListener("click", async function() {
        const confirmed = confirm("로그아웃하시겠습니까?");

        if (!confirmed) return;

        button.disabled = true;

        try {
            const { error } = await mySupabase.auth.signOut();

            if (error) throw error;

            sessionStorage.removeItem("freeBoardGuestMode");

            location.replace("index.html");

        } catch (error) {
            console.error("로그아웃 오류:", error);

            alert("로그아웃에 실패했습니다.\n" + error.message);

            button.disabled = false;
        }
    });
}

/* =========================================
   13. 마이페이지 시작
========================================= */

async function initMyPage() {
    try {
        const loggedIn = await checkMyLogin();

        if (!loggedIn) return;

        await loadMyProfile();

        initNicknameForm();
        initMyLogout();

        /*
           각 목록은 독립적으로 조회합니다.
           한 목록에서 오류가 나도 나머지 목록은 불러옵니다.
        */
        await Promise.all([
            loadMyPosts(),
            loadMyComments(),
            loadMyLikes()
        ]);

    } catch (error) {
        console.error("마이페이지 초기화 오류:", error);

        alert(
            "마이페이지를 불러오는 중 오류가 발생했습니다.\n" +
            error.message
        );
    }
}

/* =========================================
   14. 실행
========================================= */

initMyPage();
