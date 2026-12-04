/* =========================================
   1. Supabase 연결 설정
========================================= */

const SUPABASE_URL = "https://tdczrdhayrbepypdmcdo.supabase.co";

const SUPABASE_KEY = "sb_publishable_64ai58T_MxHTxd7_5icRJA_h75M4Cmf";

if (!window.supabase) {
    alert("Supabase 라이브러리를 불러오지 못했습니다. HTML 파일을 확인해 주세요.");
    throw new Error("Supabase 라이브러리가 없습니다.");
}

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


/* =========================================
   로그인 / 회원가입 공통 기능
========================================= */

let currentUser = null;
let currentNickname = "";


/* 현재 로그인한 사용자의 닉네임 불러오기 */
async function loadCurrentProfile() {
    if (!currentUser) {
        currentNickname = "";
        return;
    }

    const metadataNickname =
        currentUser.user_metadata?.nickname?.trim() || "";

    const emailNickname =
        currentUser.email?.split("@")[0]?.trim() || "";

    currentNickname = metadataNickname || emailNickname || "회원";

    const { data, error } = await supabaseClient
        .from("profiles")
        .select("nickname")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (error) {
        console.warn(
            "프로필 조회 오류. 기본 닉네임을 사용합니다:",
            error.message
        );
        return;
    }

    if (data?.nickname?.trim()) {
        currentNickname = data.nickname.trim();
    }
}


/* 로그인 상태 새로 확인 */
async function refreshAuthState() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error("로그인 상태 확인 오류:", error);
    }

    currentUser = data?.session?.user || null;

    await loadCurrentProfile();

    const status = document.getElementById("authStatus");

    if (status) {
        status.textContent = currentUser
            ? `${currentNickname}님 로그인 중`
            : "비회원으로 이용 중";
    }

    const logout = document.getElementById("logoutButton");

    if (logout) {
        logout.hidden = !currentUser;
    }

    const writeLink = document.getElementById("toolbarWriteButton");

    if (writeLink) {
        writeLink.hidden = !currentUser;
    }

    const showAuthButton = document.getElementById("showAuthButton");

    if (showAuthButton) {
        showAuthButton.hidden = !!currentUser;
    }

    const mypageButton = document.getElementById("mypageButton");

    if (mypageButton) {
        mypageButton.hidden = !currentUser;
    }

    return currentUser;
}

const authReady = refreshAuthState();


/* 로그인 / 회원가입 안내 메시지 */
function showAuthMessage(message, isError = false) {
    const box = document.getElementById("authMessage");

    if (!box) return;

    box.textContent = message;
    box.classList.toggle("error", isError);
}


/* =========================================
   로그인 및 회원가입 페이지
========================================= */

function initAuthPage() {
    const gate = document.getElementById("authGate");
    const board = document.getElementById("boardApp");

    if (!gate || !board) return;

    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");
    const showSignup = document.getElementById("showSignupButton");
    const showLogin = document.getElementById("showLoginButton");
    const guestButton = document.getElementById("guestBrowseButton");

    const showAuthButton = document.getElementById("showAuthButton");

    function enterBoard() {
        gate.hidden = true;
        board.hidden = false;
    }

    function showLoginForm() {
        loginForm.hidden = false;
        signupForm.hidden = true;
        showSignup.hidden = false;
        showLogin.hidden = true;
        showAuthMessage("");
    }

    function showSignupForm() {
        loginForm.hidden = true;
        signupForm.hidden = false;
        showSignup.hidden = true;
        showLogin.hidden = false;
        showAuthMessage("");
    }

    showSignup.addEventListener("click", showSignupForm);
    showLogin.addEventListener("click", showLoginForm);

    /* 비회원 게시판에서 로그인 화면으로 돌아가기 */
    if (showAuthButton) {
        showAuthButton.addEventListener("click", () => {
            if (currentUser) return;

            sessionStorage.removeItem("freeBoardGuestMode");

            board.hidden = true;
            gate.hidden = false;

            showLoginForm();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    }

    guestButton.addEventListener("click", () => {
        sessionStorage.setItem("freeBoardGuestMode", "true");
        enterBoard();
    });


    /* 로그인 */
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const button = loginForm.querySelector('button[type="submit"]');

        button.disabled = true;
        button.textContent = "로그인 중...";

        try {
            const { error } = await supabaseClient.auth.signInWithPassword({
                email: document.getElementById("loginEmail").value.trim(),
                password: document.getElementById("loginPassword").value
            });

            if (error) throw error;

            await refreshAuthState();

            sessionStorage.removeItem("freeBoardGuestMode");

            enterBoard();
            initToolbar();

        } catch (error) {
            showAuthMessage(
                "로그인에 실패했습니다: " + error.message,
                true
            );

        } finally {
            button.disabled = false;
            button.textContent = "로그인";
        }
    });


    /* 회원가입 */
    signupForm.addEventListener("submit", async event => {
        event.preventDefault();

        const nickname =
            document.getElementById("signupNickname").value.trim();

        const email =
            document.getElementById("signupEmail").value.trim();

        const password =
            document.getElementById("signupPassword").value;

        if (!nickname) {
            showAuthMessage("닉네임을 입력해 주세요.", true);
            return;
        }

        if (!email) {
            showAuthMessage("이메일 주소를 입력해 주세요.", true);
            return;
        }

        if (password.length < 6) {
            showAuthMessage("비밀번호는 6자 이상 입력해 주세요.", true);
            return;
        }

        const button = signupForm.querySelector('button[type="submit"]');

        button.disabled = true;
        button.textContent = "가입 중...";

        try {
            const { data, error } = await supabaseClient.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: {
                        nickname: nickname
                    }
                }
            });

            if (error) throw error;

            if (
                data.user &&
                Array.isArray(data.user.identities) &&
                data.user.identities.length === 0
            ) {
                throw new Error(
                    "이미 가입된 이메일 주소입니다. 로그인하거나 다른 이메일을 사용해 주세요."
                );
            }

            if (!data.user) {
                throw new Error(
                    "회원가입 결과를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."
                );
            }

            if (data.session) {
                currentUser = data.session.user;

                await refreshAuthState();

                sessionStorage.removeItem("freeBoardGuestMode");

                enterBoard();
                initToolbar();

            } else {
                const loginEmail = document.getElementById("loginEmail");

                if (loginEmail) {
                    loginEmail.value = email;
                }

                showLoginForm();

                showAuthMessage(
                    "가입 신청이 완료되었습니다. 이메일 인증이 필요합니다. 받은 편지함과 스팸함에서 Supabase 인증 메일을 확인하고, 인증 링크를 누른 뒤 로그인해 주세요."
                );
            }

        } catch (error) {
            console.error("회원가입 오류:", error);

            showAuthMessage(
                "회원가입에 실패했습니다: " +
                (error.message || "알 수 없는 오류"),
                true
            );

        } finally {
            button.disabled = false;
            button.textContent = "회원가입";
        }
    });


    /* 로그인 상태 변경 감지 */
    supabaseClient.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user || null;

        loadCurrentProfile().then(() => {
            const status = document.getElementById("authStatus");

            if (status) {
                status.textContent = currentUser
                    ? `${currentNickname}님 로그인 중`
                    : "비회원으로 이용 중";
            }

            const logout = document.getElementById("logoutButton");

            if (logout) {
                logout.hidden = !currentUser;
            }

            const writeLink = document.getElementById("toolbarWriteButton");

            if (writeLink) {
                writeLink.hidden = !currentUser;
            }

            const showAuthButton =
                document.getElementById("showAuthButton");

            if (showAuthButton) {
                showAuthButton.hidden = !!currentUser;
            }

            const mypageButton =
                document.getElementById("mypageButton");

            if (mypageButton) {
                mypageButton.hidden = !currentUser;
            }
        });
    });


    authReady.then(user => {
        if (user) {
            enterBoard();
            initToolbar();

        } else if (
            sessionStorage.getItem("freeBoardGuestMode") === "true"
        ) {
            enterBoard();

        } else {
            showLoginForm();
        }
    });
}


/* =========================================
   상단 로그인 / 로그아웃 메뉴
========================================= */

function initToolbar() {
    const logout = document.getElementById("logoutButton");

    if (logout && logout.dataset.bound !== "true") {
        logout.dataset.bound = "true";

        logout.addEventListener("click", async () => {
            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                alert("로그아웃에 실패했습니다: " + error.message);
                return;
            }

            sessionStorage.removeItem("freeBoardGuestMode");

            location.href = "index.html";
        });
    }

    const guest = document.getElementById("guestBrowseButton");

    if (guest && guest.dataset.bound !== "true") {
        guest.dataset.bound = "true";

        guest.addEventListener("click", () => {
            sessionStorage.setItem("freeBoardGuestMode", "true");
        });
    }
}


/* 로그인 여부 확인 */
async function requireLogin(
    message = "이 기능은 로그인 후 이용할 수 있습니다."
) {
    await authReady;

    if (currentUser) return true;

    alert(message);
    location.href = "index.html";

    return false;
}

console.log("게시판 script.js 실행 확인!");



/* =========================================
   2. 공통 변수
========================================= */

const POSTS_PER_PAGE = 10;

let posts = [];
let currentPage = 1;
let currentSearchType = "title";
let currentSearchKeyword = "";
let currentCategory = "all";

const BOARD_CATEGORIES = [
    "취미",
    "여행",
    "운동",
    "게임",
    "맛집",
    "일상",
    "기타"
];

const postList = document.getElementById("postList");
const readPanel = document.getElementById("readPanel");
const writeForm = document.getElementById("writeForm");


/* =========================================
   3. 공통 함수
========================================= */

/* HTML 특수문자 처리 */
function escapeHTML(value) {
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


/* 날짜 표시 */
function formatPostDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (isNaN(date.getTime())) return "";

    return date.toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
}


/* 좋아요 목록 가져오기 */
function getLikedPosts() {
    try {
        return JSON.parse(
            localStorage.getItem("freeBoardLikedPosts") || "[]"
        );

    } catch (error) {
        return [];
    }
}


/* 좋아요 여부 확인 */
function isPostLiked(postId) {
    return getLikedPosts().some(
        id => String(id) === String(postId)
    );
}


/* 좋아요 상태 저장 */
function setPostLiked(postId, liked) {
    let likedPosts = getLikedPosts();

    likedPosts = likedPosts.filter(
        id => String(id) !== String(postId)
    );

    if (liked) {
        likedPosts.push(postId);
    }

    localStorage.setItem(
        "freeBoardLikedPosts",
        JSON.stringify(likedPosts)
    );
}


/* 게시글 상세 페이지 이동 */
function openPost(postId) {
    location.href = "read.html?id=" + encodeURIComponent(postId);
}



/* =========================================
   4. 게시글 검색 결과 계산
========================================= */

function getFilteredPosts() {
    return posts.filter(post => {
        const postCategory = post.category || "기타";

        if (
            currentCategory !== "all" &&
            postCategory !== currentCategory
        ) {
            return false;
        }

        if (!currentSearchKeyword) return true;

        const target = String(
            post[currentSearchType] || ""
        ).toLowerCase();

        return target.includes(
            currentSearchKeyword.toLowerCase()
        );
    });
}



/* =========================================
   카테고리 메뉴 출력
========================================= */

function renderCategoryMenu() {
    const menu = document.getElementById("categoryMenu");

    if (!menu) return;

    const items = [
        { value: "all", label: "전체 게시글" },
        ...BOARD_CATEGORIES.map(name => ({
            value: name,
            label: name
        }))
    ];

    menu.innerHTML = items.map(item => {
        const count = item.value === "all"
            ? posts.length
            : posts.filter(
                post => (post.category || "기타") === item.value
            ).length;

        return `
            <button
                type="button"
                class="category-button ${
                    currentCategory === item.value ? "active" : ""
                }"
                data-category="${escapeHTML(item.value)}"
            >
                <span>${escapeHTML(item.label)}</span>
                <span class="category-count">${count}</span>
            </button>
        `;
    }).join("");

    const title = document.getElementById("listTitle");

    if (title) {
        title.textContent = currentCategory === "all"
            ? "전체 게시글"
            : currentCategory;
    }
}



/* =========================================
   5. 게시글 목록 출력
   SNS 카드형 피드
========================================= */

function renderPosts() {
    if (!postList) return;

    const filteredPosts = getFilteredPosts();

    const totalPages = Math.ceil(
        filteredPosts.length / POSTS_PER_PAGE
    );

    if (totalPages === 0) {
        currentPage = 1;

    } else {
        currentPage = Math.min(
            Math.max(currentPage, 1),
            totalPages
        );
    }

    const startIndex = (currentPage - 1) * POSTS_PER_PAGE;

    const pagePosts = filteredPosts.slice(
        startIndex,
        startIndex + POSTS_PER_PAGE
    );

    const countElement = document.getElementById("postCount");

    if (countElement) {
        countElement.textContent = filteredPosts.length;
    }

    renderCategoryMenu();


    /* 게시글이 없는 경우 */
    if (pagePosts.length === 0) {
        postList.innerHTML = `
            <div class="empty">
                등록된 게시글이 없습니다.
            </div>
        `;

        renderPagination(totalPages);
        return;
    }


    /* SNS 카드형 게시글 출력 */
    postList.innerHTML = pagePosts.map(post => {

        const author = String(post.author || "회원");

        const avatarText = escapeHTML(
            author.trim().charAt(0) || "?"
        );

        const postId = encodeURIComponent(post.id);

        const title = escapeHTML(post.title || "제목 없음");

        const content = escapeHTML(post.content || "");

        const category = escapeHTML(post.category || "기타");

        const date = escapeHTML(
            formatPostDate(post.created_at)
        );

        const likes = Number(post.likes_count) || 0;

        const comments = Number(post.commentCount) || 0;

        return `
            <article class="post-card">

                <!-- 작성자 정보 -->
                <div class="post-card-header">

                    <div class="post-avatar">
                        ${avatarText}
                    </div>

                    <div class="post-author-info">

                        <span class="post-author">
                            ${escapeHTML(author)}
                        </span>

                        <div class="post-meta">

                            <span class="post-category">
                                ${category}
                            </span>

                            <span class="post-meta-dot">·</span>

                            <span>${date}</span>

                        </div>

                    </div>

                </div>


                <!-- 게시글 내용 -->
                <div class="post-card-content">

                    <a
                        href="read.html?id=${postId}"
                        class="post-card-title"
                    >
                        ${title}
                    </a>

                    <p class="post-card-text">${content}</p>

                    <a
                        href="read.html?id=${postId}"
                        class="post-read-more"
                    >
                        자세히 보기
                    </a>

                </div>


                <!-- 좋아요 / 댓글 -->
                <div class="post-card-footer">

                    <a
                        href="read.html?id=${postId}"
                        class="post-card-action like-action"
                        aria-label="좋아요 ${likes}개"
                    >
                        <span class="action-icon">♡</span>
                        <span>좋아요 ${likes}</span>
                    </a>

                    <a
                        href="read.html?id=${postId}"
                        class="post-card-action comment-action"
                        aria-label="댓글 ${comments}개"
                    >
                        <span class="action-icon">○</span>
                        <span>댓글 ${comments}</span>
                    </a>

                </div>

            </article>
        `;

    }).join("");


    renderPagination(totalPages);
}



/* =========================================
   6. 페이지네이션
========================================= */

function renderPagination(totalPages) {
    const pagination = document.getElementById("pagination");

    if (!pagination) return;

    if (totalPages <= 1) {
        pagination.innerHTML = "";
        return;
    }

    let html = `
        <button
            type="button"
            class="page-button"
            data-page="${currentPage - 1}"
            ${currentPage === 1 ? "disabled" : ""}
        >
            이전
        </button>
    `;

    for (let i = 1; i <= totalPages; i++) {
        html += `
            <button
                type="button"
                class="page-button ${
                    i === currentPage ? "active" : ""
                }"
                data-page="${i}"
            >
                ${i}
            </button>
        `;
    }

    html += `
        <button
            type="button"
            class="page-button"
            data-page="${currentPage + 1}"
            ${currentPage === totalPages ? "disabled" : ""}
        >
            다음
        </button>
    `;

    pagination.innerHTML = html;
}


/* 페이지 이동 */
function changePage(page) {
    const totalPages = Math.ceil(
        getFilteredPosts().length / POSTS_PER_PAGE
    );

    if (page < 1 || page > totalPages) return;

    currentPage = page;

    renderPosts();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}



/* =========================================
   7. 검색 기능
========================================= */

function searchPosts() {
    const searchType = document.getElementById("searchType");
    const searchInput = document.getElementById("searchInput");

    if (!searchType || !searchInput) return;

    currentSearchType = searchType.value;
    currentSearchKeyword = searchInput.value.trim();

    currentPage = 1;

    renderPosts();
}


function resetSearch() {
    const searchType = document.getElementById("searchType");
    const searchInput = document.getElementById("searchInput");

    if (searchType) searchType.value = "title";
    if (searchInput) searchInput.value = "";

    currentSearchType = "title";
    currentSearchKeyword = "";
    currentPage = 1;

    renderPosts();
}
/* =========================================
   8. 글목록 페이지 초기화
========================================= */

async function initListPage() {
    await authReady;

    initToolbar();

    if (!postList) return;

    postList.innerHTML = `
        <div class="empty">
            게시글을 불러오는 중입니다.
        </div>
    `;

    const categoryMenu = document.getElementById("categoryMenu");
    const searchButton = document.getElementById("searchButton");
    const resetSearchButton = document.getElementById("resetSearchButton");
    const searchInput = document.getElementById("searchInput");
    const pagination = document.getElementById("pagination");

    if (categoryMenu) {
        categoryMenu.addEventListener("click", function(event) {
            const button = event.target.closest("[data-category]");

            if (!button) return;

            currentCategory = button.dataset.category;
            currentPage = 1;

            renderPosts();
        });
    }

    if (searchButton) {
        searchButton.addEventListener("click", searchPosts);
    }

    if (resetSearchButton) {
        resetSearchButton.addEventListener("click", resetSearch);
    }

    if (searchInput) {
        searchInput.addEventListener("keydown", function(event) {
            if (event.key === "Enter") {
                event.preventDefault();
                searchPosts();
            }
        });
    }

    if (pagination) {
        pagination.addEventListener("click", function(event) {
            const button = event.target.closest("[data-page]");

            if (!button || button.disabled) return;

            changePage(Number(button.dataset.page));
        });
    }

    try {
        const { data: postData, error: postError } =
            await supabaseClient
                .from("board_posts")
                .select("*")
                .order("created_at", { ascending: false })
                .order("id", { ascending: false });

        if (postError) throw postError;

        const { data: commentData, error: commentError } =
            await supabaseClient
                .from("board_comments")
                .select("post_id");

        if (commentError) throw commentError;

        posts = (postData || []).map(post => {
            const commentCount = (commentData || []).filter(
                comment =>
                    String(comment.post_id) === String(post.id)
            ).length;

            return {
                ...post,
                commentCount
            };
        });

        currentPage = 1;

        renderPosts();

    } catch (error) {
        console.error("게시글 목록 오류:", error);

        postList.innerHTML = `
            <div class="empty">
                게시글을 불러오지 못했습니다.
                <br>
                오류: ${escapeHTML(error.message)}
            </div>
        `;

        const countElement = document.getElementById("postCount");

        if (countElement) {
            countElement.textContent = "0";
        }
    }
}



/* =========================================
   9. 글쓰기 페이지 초기화
========================================= */

async function initWritePage() {
    if (!writeForm) return;

    await authReady;

    initToolbar();

    if (
        !await requireLogin(
            "글쓰기는 로그인 후 이용할 수 있습니다."
        )
    ) {
        return;
    }

    writeForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const author = currentNickname;

        const title =
            document.getElementById("title").value.trim();

        const content =
            document.getElementById("content").value.trim();

        const category =
            document.getElementById("category").value;

        if (!currentUser || !author || !title || !content || !category) {
            alert("로그인 상태와 게시글 항목을 확인해 주세요.");
            return;
        }

        const submitButton = writeForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;
        submitButton.textContent = "등록 중...";

        try {
            const { error } = await supabaseClient
                .from("board_posts")
                .insert({
                    author: author,
                    title: title,
                    content: content,
                    category: category,
                    user_id: currentUser.id
                });

            if (error) throw error;

            alert("게시글이 등록되었습니다!");

            location.href = "index.html";

        } catch (error) {
            console.error("게시글 등록 오류:", error);

            alert(
                "게시글 등록에 실패했습니다.\n" +
                "오류 내용: " + error.message
            );

            submitButton.disabled = false;
            submitButton.textContent = "게시글 등록";
        }
    });
}



/* =========================================
   10. 게시글 상세보기
========================================= */

async function initReadPage() {
    if (!readPanel) return;

    await authReady;

    initToolbar();

    const params = new URLSearchParams(location.search);
    const postId = params.get("id");

    const readError = document.getElementById("readError");
    const readContent = document.getElementById("readContent");

    if (!postId) {
        readError.hidden = false;
        return;
    }

    try {
        const { data: post, error } = await supabaseClient
            .from("board_posts")
            .select("*")
            .eq("id", postId)
            .single();

        if (error) throw error;

        window.currentBoardPost = post;

        document.getElementById("detailTitle").textContent =
            post.title;

        document.getElementById("detailCategory").textContent =
            post.category || "기타";

        document.getElementById("detailAuthor").textContent =
            "작성자: " + post.author;

        document.getElementById("detailDate").textContent =
            formatPostDate(post.created_at);

        document.getElementById("detailText").textContent =
            post.content;

        await updateLikeButton(post);

        readError.hidden = true;
        readContent.hidden = false;

        initLikeButton(post);
        initEditForm(post);
        initDeleteButton(post);
        initCommentForm(post.id);

        await loadComments(post.id);

    } catch (error) {
        console.error("상세보기 오류:", error);

        readError.hidden = false;
        readContent.hidden = true;

        readError.innerHTML = `
            게시글을 불러오지 못했습니다.
            <p>오류: ${escapeHTML(error.message)}</p>
            <p><a href="index.html">글목록으로 돌아가기</a></p>
        `;
    }
}



/* =========================================
   11. 좋아요 기능
========================================= */

async function updateLikeButton(post) {
    const button = document.getElementById("detailLikeButton");

    if (!button) return;

    let liked = false;

    if (currentUser) {
        const { data, error } = await supabaseClient
            .from("board_post_likes")
            .select("id")
            .eq("post_id", post.id)
            .eq("user_id", currentUser.id)
            .maybeSingle();

        if (error) {
            console.error("좋아요 상태 조회 오류:", error);
        }

        liked = !!data;
    }

    button.textContent =
        `♥ 좋아요 ${Number(post.likes_count) || 0}`;

    button.classList.toggle("liked", liked);
    button.disabled = false;

    button.title = currentUser
        ? "좋아요"
        : "로그인 후 이용할 수 있습니다.";

    if (!currentUser) {
        button.textContent =
            `♥ 좋아요 ${Number(post.likes_count) || 0} · 로그인 필요`;
    }
}


function initLikeButton(post) {
    const button = document.getElementById("detailLikeButton");

    if (!button) return;

    button.addEventListener("click", async function() {
        if (!currentUser) {
            alert("좋아요는 로그인 후 이용할 수 있습니다.");
            return;
        }

        button.disabled = true;

        try {
            const { data: existing, error: findError } =
                await supabaseClient
                    .from("board_post_likes")
                    .select("id")
                    .eq("post_id", post.id)
                    .eq("user_id", currentUser.id)
                    .maybeSingle();

            if (findError) throw findError;

            if (existing) {
                const { error } = await supabaseClient
                    .from("board_post_likes")
                    .delete()
                    .eq("post_id", post.id)
                    .eq("user_id", currentUser.id);

                if (error) throw error;

                post.likes_count = Math.max(
                    0,
                    (Number(post.likes_count) || 0) - 1
                );

            } else {
                const { error } = await supabaseClient
                    .from("board_post_likes")
                    .insert({
                        post_id: post.id,
                        user_id: currentUser.id
                    });

                if (error) throw error;

                post.likes_count =
                    (Number(post.likes_count) || 0) + 1;
            }

            const { data: latest, error: countError } =
                await supabaseClient
                    .from("board_posts")
                    .select("likes_count")
                    .eq("id", post.id)
                    .single();

            if (!countError && latest) {
                post.likes_count = latest.likes_count;
            }

            await updateLikeButton(post);

        } catch (error) {
            console.error("좋아요 오류:", error);

            alert(
                "좋아요 처리에 실패했습니다. 좋아요 테이블 설정 여부를 확인해 주세요.\n" +
                error.message
            );

        } finally {
            button.disabled = !currentUser;
        }
    });
}



/* =========================================
   12. 게시글 수정
========================================= */

function initEditForm(post) {
    const editButton = document.getElementById("editButton");
    const editForm = document.getElementById("editForm");
    const cancelButton = document.getElementById("cancelEditButton");

    if (!editButton || !editForm || !cancelButton) return;

    const isOwner =
        !!currentUser && post.user_id === currentUser.id;

    editButton.hidden = !isOwner;

    if (!isOwner) return;

    editButton.addEventListener("click", function() {
        document.getElementById("editTitle").value = post.title;
        document.getElementById("editContent").value = post.content;
        document.getElementById("editCategory").value =
            post.category || "기타";

        editForm.hidden = false;

        editForm.scrollIntoView({
            behavior: "smooth"
        });
    });

    cancelButton.addEventListener("click", function() {
        editForm.hidden = true;
    });

    editForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const title =
            document.getElementById("editTitle").value.trim();

        const content =
            document.getElementById("editContent").value.trim();

        const category =
            document.getElementById("editCategory").value;

        if (!title || !content || !category) {
            alert("모든 항목을 입력해 주세요.");
            return;
        }

        const submitButton = editForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;

        try {
            const { error } = await supabaseClient
                .from("board_posts")
                .update({
                    title,
                    content,
                    category
                })
                .eq("id", post.id);

            if (error) throw error;

            alert("게시글이 수정되었습니다.");

            location.reload();

        } catch (error) {
            console.error("게시글 수정 오류:", error);

            alert("수정에 실패했습니다.\n" + error.message);

            submitButton.disabled = false;
        }
    });
}



/* =========================================
   13. 게시글 삭제
========================================= */

function initDeleteButton(post) {
    const deleteButton = document.getElementById("deleteButton");

    if (!deleteButton) return;

    const isOwner =
        !!currentUser && post.user_id === currentUser.id;

    deleteButton.hidden = !isOwner;

    if (!isOwner) return;

    deleteButton.addEventListener("click", async function() {
        const confirmed = confirm(
            "정말 이 게시글을 삭제하시겠습니까?\n댓글도 함께 삭제됩니다."
        );

        if (!confirmed) return;

        try {
            const { error } = await supabaseClient
                .from("board_posts")
                .delete()
                .eq("id", post.id);

            if (error) throw error;

            alert("게시글이 삭제되었습니다.");

            location.href = "index.html";

        } catch (error) {
            console.error("게시글 삭제 오류:", error);

            alert("삭제에 실패했습니다.\n" + error.message);
        }
    });
}



/* =========================================
   14. 댓글 등록 및 답글 등록
========================================= */

function initCommentForm(postId) {
    const form = document.getElementById("commentForm");
    const commentBox = document.getElementById("commentContent");

    if (!form || !commentBox) return;

    if (!currentUser) {
        commentBox.placeholder =
            "댓글 작성은 로그인 후 이용할 수 있습니다.";

        commentBox.disabled = true;

        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        return;
    }

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const author = currentNickname;

        const content =
            document.getElementById("commentContent").value.trim();

        if (!currentUser || !author || !content) {
            alert("로그인 상태와 댓글 내용을 확인해 주세요.");
            return;
        }

        const button = form.querySelector('button[type="submit"]');

        button.disabled = true;

        try {
            const { error } = await supabaseClient
                .from("board_comments")
                .insert({
                    post_id: postId,
                    parent_id: null,
                    author: author,
                    content: content,
                    user_id: currentUser.id
                });

            if (error) throw error;

            document.getElementById("commentContent").value = "";

            await loadComments(postId);

        } catch (error) {
            console.error("댓글 등록 오류:", error);

            alert("댓글 등록에 실패했습니다.\n" + error.message);

        } finally {
            button.disabled = false;
        }
    });
}
/* =========================================
   15. 댓글 목록 / 답글 / 수정 / 삭제
========================================= */

async function loadComments(postId) {
    const commentList = document.getElementById("commentList");

    if (!commentList) return;

    try {
        const { data: comments, error } = await supabaseClient
            .from("board_comments")
            .select("*")
            .eq("post_id", postId)
            .order("created_at", { ascending: true });

        if (error) throw error;

        const allComments = comments || [];

        window.currentBoardComments = allComments;

        const commentCount = document.getElementById("commentCount");

        if (commentCount) {
            commentCount.textContent = allComments.length;
        }

        if (allComments.length === 0) {
            commentList.innerHTML =
                '<p class="empty">아직 댓글이 없습니다.</p>';

            return;
        }

        const commentIds = new Set(
            allComments.map(comment => String(comment.id))
        );

        const rootComments = allComments.filter(comment =>
            comment.parent_id === null ||
            comment.parent_id === undefined ||
            !commentIds.has(String(comment.parent_id))
        );

        function renderCommentActions(comment, allowReply) {
            const isOwner =
                !!currentUser && comment.user_id === currentUser.id;

            return `
                <div class="comment-buttons">

                    ${
                        allowReply && currentUser
                            ? `
                                <button
                                    type="button"
                                    class="comment-action"
                                    data-comment-action="reply"
                                    data-comment-id="${escapeHTML(comment.id)}"
                                >
                                    답글
                                </button>
                            `
                            : ""
                    }

                    ${
                        isOwner
                            ? `
                                <button
                                    type="button"
                                    class="comment-action"
                                    data-comment-action="edit"
                                    data-comment-id="${escapeHTML(comment.id)}"
                                >
                                    수정
                                </button>

                                <button
                                    type="button"
                                    class="comment-action delete-action"
                                    data-comment-action="delete"
                                    data-comment-id="${escapeHTML(comment.id)}"
                                >
                                    삭제
                                </button>
                            `
                            : ""
                    }

                </div>
            `;
        }


        function renderReply(reply) {
            return `
                <div class="comment-reply-item">

                    <div class="reply-mark">↳</div>

                    <div class="comment-main">

                        <div class="comment-author">
                            ${escapeHTML(reply.author)}
                        </div>

                        <div class="comment-text">
                            ${escapeHTML(reply.content)}
                        </div>

                        <div class="comment-date">
                            ${escapeHTML(formatPostDate(reply.created_at))}
                        </div>

                    </div>

                    ${renderCommentActions(reply, false)}

                </div>
            `;
        }


        commentList.innerHTML = rootComments.map(comment => {
            const replies = allComments.filter(reply =>
                String(reply.parent_id) === String(comment.id)
            );

            return `
                <article
                    class="comment-item"
                    data-root-comment-id="${escapeHTML(comment.id)}"
                >

                    <div class="comment-row">

                        <div class="comment-main">

                            <div class="comment-author">
                                ${escapeHTML(comment.author)}
                            </div>

                            <div class="comment-text">
                                ${escapeHTML(comment.content)}
                            </div>

                            <div class="comment-date">
                                ${escapeHTML(formatPostDate(comment.created_at))}
                            </div>

                        </div>

                        ${renderCommentActions(comment, true)}

                    </div>


                    ${
                        replies.length
                            ? `
                                <div class="comment-replies">
                                    ${replies.map(renderReply).join("")}
                                </div>
                            `
                            : ""
                    }


                    <div
                        class="reply-form-wrap"
                        data-reply-form-wrap="${escapeHTML(comment.id)}"
                    ></div>

                </article>
            `;
        }).join("");


        if (commentList.dataset.eventsBound !== "true") {
            commentList.dataset.eventsBound = "true";


            /* 수정 / 삭제 / 답글 버튼 */
            commentList.addEventListener("click", async function(event) {
                const button = event.target.closest(
                    "[data-comment-action]"
                );

                if (!button) return;

                const action = button.dataset.commentAction;
                const commentId = button.dataset.commentId;

                const targetComment =
                    (window.currentBoardComments || []).find(item =>
                        String(item.id) === String(commentId)
                    );

                if (!targetComment) return;

                if (!currentUser) {
                    alert("로그인 후 이용할 수 있습니다.");
                    return;
                }

                if (
                    (action === "edit" || action === "delete") &&
                    targetComment.user_id !== currentUser.id
                ) {
                    alert(
                        "본인이 작성한 댓글만 수정하거나 삭제할 수 있습니다."
                    );
                    return;
                }


                /* 답글 작성 */
                if (action === "reply") {
                    const root = button.closest(
                        "[data-root-comment-id]"
                    );

                    const wrap = root.querySelector(
                        "[data-reply-form-wrap]"
                    );

                    if (wrap.innerHTML.trim()) {
                        wrap.innerHTML = "";
                        return;
                    }

                    wrap.innerHTML = `
                        <form
                            class="reply-form"
                            data-reply-form
                            data-parent-id="${escapeHTML(targetComment.id)}"
                        >

                            <textarea
                                name="replyContent"
                                rows="2"
                                placeholder="답글을 입력하세요."
                                required
                            ></textarea>

                            <div class="reply-form-actions">

                                <button
                                    type="button"
                                    class="comment-action"
                                    data-cancel-reply
                                >
                                    취소
                                </button>

                                <button
                                    type="submit"
                                    class="button primary"
                                >
                                    답글 등록
                                </button>

                            </div>

                        </form>
                    `;

                    wrap.querySelector("textarea").focus();

                    return;
                }


                /* 댓글 수정 */
                if (action === "edit") {
                    const newContent = prompt(
                        "수정할 내용을 입력해 주세요.",
                        targetComment.content
                    );

                    if (newContent === null) return;

                    const trimmedContent = newContent.trim();

                    if (!trimmedContent) {
                        alert("내용을 입력해 주세요.");
                        return;
                    }

                    try {
                        const { error } = await supabaseClient
                            .from("board_comments")
                            .update({
                                content: trimmedContent
                            })
                            .eq("id", commentId)
                            .eq("post_id", postId);

                        if (error) throw error;

                        await loadComments(postId);

                    } catch (error) {
                        console.error("댓글 수정 오류:", error);

                        alert(
                            "댓글 수정에 실패했습니다.\n" +
                            error.message
                        );
                    }

                    return;
                }


                /* 댓글 삭제 */
                if (action === "delete") {
                    const hasReplies =
                        (window.currentBoardComments || []).some(item =>
                            String(item.parent_id) === String(commentId)
                        );

                    const message = hasReplies
                        ? "이 댓글과 여기에 달린 답글을 모두 삭제하시겠습니까?"
                        : "이 댓글을 삭제하시겠습니까?";

                    if (!confirm(message)) return;

                    try {
                        const { error } = await supabaseClient
                            .from("board_comments")
                            .delete()
                            .eq("id", commentId)
                            .eq("post_id", postId);

                        if (error) throw error;

                        await loadComments(postId);

                    } catch (error) {
                        console.error("댓글 삭제 오류:", error);

                        alert(
                            "댓글 삭제에 실패했습니다.\n" +
                            error.message
                        );
                    }
                }
            });


            /* 답글 작성 취소 */
            commentList.addEventListener("click", function(event) {
                const cancelButton = event.target.closest(
                    "[data-cancel-reply]"
                );

                if (!cancelButton) return;

                const form = cancelButton.closest(".reply-form");

                if (form) {
                    form.remove();
                }
            });


            /* 답글 등록 */
            commentList.addEventListener("submit", async function(event) {
                const form = event.target.closest("[data-reply-form]");

                if (!form) return;

                event.preventDefault();

                const author = currentNickname;

                const content =
                    form.elements.replyContent.value.trim();

                const parentId = form.dataset.parentId;

                const submitButton = form.querySelector(
                    'button[type="submit"]'
                );

                if (!currentUser || !author || !content) {
                    alert("로그인 상태와 답글 내용을 확인해 주세요.");
                    return;
                }

                submitButton.disabled = true;

                try {
                    const { error } = await supabaseClient
                        .from("board_comments")
                        .insert({
                            post_id: postId,
                            parent_id: parentId,
                            author: author,
                            content: content,
                            user_id: currentUser.id
                        });

                    if (error) throw error;

                    await loadComments(postId);

                } catch (error) {
                    console.error("답글 등록 오류:", error);

                    alert(
                        "답글 등록에 실패했습니다.\n" +
                        error.message
                    );

                    submitButton.disabled = false;
                }
            });
        }

    } catch (error) {
        console.error("댓글 불러오기 오류:", error);

        commentList.innerHTML = `
            <p class="empty">
                댓글을 불러오지 못했습니다.<br>
                오류: ${escapeHTML(error.message)}
            </p>
        `;
    }
}



/* =========================================
   16. 마이페이지 기능
========================================= */

const mypageRoot = document.getElementById("mypageRoot");


/* 마이페이지 로그인 확인 및 초기화 */
async function initMypage() {
    if (!mypageRoot) return;

    await authReady;

    initToolbar();

    if (
        !await requireLogin(
            "마이페이지는 로그인 후 이용할 수 있습니다."
        )
    ) {
        return;
    }

    renderMypageProfile();

    await loadMyPosts();
    await loadMyComments();
    await loadMyLikedPosts();

    initMypageEvents();
}


/* 내 프로필 출력 */
function renderMypageProfile() {
    const nicknameInput =
        document.getElementById("mypageNickname");

    const emailInput =
        document.getElementById("mypageEmail");

    const status =
        document.getElementById("mypageStatus");

    if (nicknameInput) {
        nicknameInput.value = currentNickname;
    }

    if (emailInput) {
        emailInput.value = currentUser?.email || "";
    }

    if (status) {
        status.textContent = `${currentNickname}님 환영합니다.`;
    }
}


/* 닉네임 수정 */
async function updateMyNickname() {
    if (!currentUser) {
        alert("로그인이 필요합니다.");
        return;
    }

    const nicknameInput =
        document.getElementById("mypageNickname");

    const saveButton =
        document.getElementById("saveNicknameButton");

    if (!nicknameInput) return;

    const newNickname = nicknameInput.value.trim();

    if (!newNickname) {
        alert("닉네임을 입력해 주세요.");
        nicknameInput.focus();
        return;
    }

    if (newNickname.length > 30) {
        alert("닉네임은 30자 이하로 입력해 주세요.");
        return;
    }

    if (newNickname === currentNickname) {
        alert("기존 닉네임과 동일합니다.");
        return;
    }

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "저장 중...";
    }

    try {
        /*
           profiles 테이블의 내 닉네임을 수정합니다.
           기존 게시글과 댓글의 작성자 기록은 변경하지 않습니다.
        */

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .update({
                    nickname: newNickname
                })
                .eq("id", currentUser.id)
                .select("id")
                .maybeSingle();

        if (profileError) throw profileError;


        /*
           profiles에 아직 내 정보가 없는 경우
           새 프로필을 생성합니다.
        */

        if (!profile) {
            const { error: insertError } = await supabaseClient
                .from("profiles")
                .insert({
                    id: currentUser.id,
                    nickname: newNickname
                });

            if (insertError) throw insertError;
        }


        /*
           Supabase Auth 사용자 메타데이터도 함께 수정합니다.
        */

        const { error: authError } =
            await supabaseClient.auth.updateUser({
                data: {
                    nickname: newNickname
                }
            });

        if (authError) {
            console.warn(
                "인증 사용자 메타데이터 수정 안내:",
                authError.message
            );
        }

        currentNickname = newNickname;

        const status = document.getElementById("authStatus");

        if (status) {
            status.textContent = `${currentNickname}님 로그인 중`;
        }

        const mypageStatus =
            document.getElementById("mypageStatus");

        if (mypageStatus) {
            mypageStatus.textContent =
                "닉네임이 변경되었습니다.";
        }

        alert("닉네임이 수정되었습니다.");

    } catch (error) {
        console.error("닉네임 수정 오류:", error);

        alert(
            "닉네임 수정에 실패했습니다.\n" +
            error.message
        );

    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = "닉네임 저장";
        }
    }
}



/* =========================================
   17. 내가 작성한 게시글
========================================= */

async function loadMyPosts() {
    const area = document.getElementById("myPostList");

    if (!area || !currentUser) return;

    area.innerHTML =
        '<p class="empty">게시글을 불러오는 중입니다.</p>';

    try {
        const { data, error } = await supabaseClient
            .from("board_posts")
            .select("*")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const myPosts = data || [];

        const count = document.getElementById("myPostCount");

        if (count) {
            count.textContent = myPosts.length;
        }

        if (myPosts.length === 0) {
            area.innerHTML =
                '<p class="empty">작성한 게시글이 없습니다.</p>';
            return;
        }

        area.innerHTML = myPosts.map(post => `
            <article class="mypage-item">

                <div class="mypage-item-main">

                    <a
                        href="read.html?id=${encodeURIComponent(post.id)}"
                        class="mypage-item-title"
                    >
                        ${escapeHTML(post.title)}
                    </a>

                    <p class="mypage-item-info">
                        ${escapeHTML(post.category || "기타")}
                        · ${escapeHTML(formatPostDate(post.created_at))}
                        · 좋아요 ${Number(post.likes_count) || 0}
                    </p>

                </div>

            </article>
        `).join("");

    } catch (error) {
        console.error("내 게시글 조회 오류:", error);

        area.innerHTML = `
            <p class="empty">
                게시글을 불러오지 못했습니다.
                <br>${escapeHTML(error.message)}
            </p>
        `;
    }
}



/* =========================================
   18. 내가 작성한 댓글
========================================= */

async function loadMyComments() {
    const area = document.getElementById("myCommentList");

    if (!area || !currentUser) return;

    area.innerHTML =
        '<p class="empty">댓글을 불러오는 중입니다.</p>';

    try {
        const { data: comments, error } = await supabaseClient
            .from("board_comments")
            .select("*")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const myComments = comments || [];

        const count = document.getElementById("myCommentCount");

        if (count) {
            count.textContent = myComments.length;
        }

        if (myComments.length === 0) {
            area.innerHTML =
                '<p class="empty">작성한 댓글이 없습니다.</p>';
            return;
        }

        const postIds = [
            ...new Set(myComments.map(comment => comment.post_id))
        ];

        const { data: relatedPosts, error: postError } =
            await supabaseClient
                .from("board_posts")
                .select("id, title")
                .in("id", postIds);

        if (postError) throw postError;

        const postMap = new Map(
            (relatedPosts || []).map(post => [
                String(post.id),
                post
            ])
        );

        area.innerHTML = myComments.map(comment => {
            const post = postMap.get(String(comment.post_id));

            return `
                <article class="mypage-item">

                    <div class="mypage-item-main">

                        <p class="mypage-comment-content">
                            ${escapeHTML(comment.content)}
                        </p>

                        <p class="mypage-item-info">
                            ${escapeHTML(formatPostDate(comment.created_at))}
                        </p>

                        ${
                            post
                                ? `
                                    <a
                                        href="read.html?id=${encodeURIComponent(post.id)}"
                                        class="mypage-origin-link"
                                    >
                                        원문: ${escapeHTML(post.title)}
                                    </a>
                                `
                                : `
                                    <span class="mypage-item-info">
                                        원문 게시글을 찾을 수 없습니다.
                                    </span>
                                `
                        }

                    </div>

                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("내 댓글 조회 오류:", error);

        area.innerHTML = `
            <p class="empty">
                댓글을 불러오지 못했습니다.
                <br>${escapeHTML(error.message)}
            </p>
        `;
    }
}



/* =========================================
   19. 내가 좋아요한 게시글
========================================= */

async function loadMyLikedPosts() {
    const area = document.getElementById("myLikedPostList");

    if (!area || !currentUser) return;

    area.innerHTML =
        '<p class="empty">좋아요 목록을 불러오는 중입니다.</p>';

    try {
        const { data: likes, error: likeError } =
            await supabaseClient
                .from("board_post_likes")
                .select("post_id")
                .eq("user_id", currentUser.id);

        if (likeError) throw likeError;

        const likedPostIds = [
            ...new Set((likes || []).map(item => item.post_id))
        ];

        const count =
            document.getElementById("myLikedPostCount");

        if (count) {
            count.textContent = likedPostIds.length;
        }

        if (likedPostIds.length === 0) {
            area.innerHTML =
                '<p class="empty">좋아요한 게시글이 없습니다.</p>';
            return;
        }

        const { data: likedPosts, error: postError } =
            await supabaseClient
                .from("board_posts")
                .select("*")
                .in("id", likedPostIds)
                .order("created_at", { ascending: false });

        if (postError) throw postError;

        if (!likedPosts || likedPosts.length === 0) {
            area.innerHTML =
                '<p class="empty">좋아요한 게시글이 없습니다.</p>';
            return;
        }

        area.innerHTML = likedPosts.map(post => `
            <article class="mypage-item">

                <div class="mypage-item-main">

                    <a
                        href="read.html?id=${encodeURIComponent(post.id)}"
                        class="mypage-item-title"
                    >
                        ${escapeHTML(post.title)}
                    </a>

                    <p class="mypage-item-info">
                        ${escapeHTML(post.author)}
                        · ${escapeHTML(post.category || "기타")}
                        · ${escapeHTML(formatPostDate(post.created_at))}
                    </p>

                </div>

            </article>
        `).join("");

    } catch (error) {
        console.error("좋아요 게시글 조회 오류:", error);

        area.innerHTML = `
            <p class="empty">
                좋아요 목록을 불러오지 못했습니다.
                <br>${escapeHTML(error.message)}
            </p>
        `;
    }
}



/* =========================================
   20. 마이페이지 이벤트
========================================= */

function initMypageEvents() {
    const saveButton =
        document.getElementById("saveNicknameButton");

    if (saveButton && saveButton.dataset.bound !== "true") {
        saveButton.dataset.bound = "true";

        saveButton.addEventListener("click", updateMyNickname);
    }

    const refreshButton =
        document.getElementById("refreshMypageButton");

    if (refreshButton && refreshButton.dataset.bound !== "true") {
        refreshButton.dataset.bound = "true";

        refreshButton.addEventListener("click", async function() {
            refreshButton.disabled = true;
            refreshButton.textContent = "새로고침 중...";

            await loadMyPosts();
            await loadMyComments();
            await loadMyLikedPosts();

            refreshButton.disabled = false;
            refreshButton.textContent = "목록 새로고침";
        });
    }
}



/* =========================================
   21. 페이지별 기능 실행
========================================= */

initAuthPage();

if (writeForm) {
    initWritePage();
}

if (postList) {
    initListPage();
}

if (readPanel) {
    initReadPage();
}

if (mypageRoot) {
    initMypage();
}