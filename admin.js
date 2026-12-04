
// =========================================
// 1. Supabase 연결
// =========================================

const SUPABASE_URL = "https://tdczrdhayrbepypdmcdo.supabase.co";

const SUPABASE_KEY = "sb_publishable_64ai58T_MxHTxd7_5icRJA_h75M4Cmf";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


// =========================================
// 2. HTML 요소 가져오기
// =========================================

const adminEmail = document.getElementById("adminEmail");
const statusMessage = document.getElementById("statusMessage");
const adminContent = document.getElementById("adminContent");

const postTotal = document.getElementById("postTotal");
const commentTotal = document.getElementById("commentTotal");

const adminPostList = document.getElementById("adminPostList");
const adminCommentList = document.getElementById("adminCommentList");

const logoutButton = document.getElementById("logoutButton");
const refreshPostsButton = document.getElementById("refreshPostsButton");
const refreshCommentsButton = document.getElementById("refreshCommentsButton");


// =========================================
// 3. 공통 함수
// =========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[char];
    });
}


function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleString("ko-KR");
}


function showStatus(message, isError = false) {
    statusMessage.textContent = message;

    statusMessage.classList.toggle("error-message", isError);
    statusMessage.classList.remove("hidden");
}


// =========================================
// 4. 관리자 로그인 및 권한 확인
// =========================================

async function checkAdmin() {
    try {
        const { data, error } = await supabaseClient.auth.getUser();

        if (error || !data.user) {
            alert("로그인이 필요합니다.");
            location.replace("index.html");
            return false;
        }

        const user = data.user;

        adminEmail.textContent = user.email || "관리자";

        const { data: isAdmin, error: adminError } =
            await supabaseClient.rpc("is_admin");

        if (adminError) {
            console.error("관리자 확인 오류:", adminError);
            showStatus("관리자 권한 확인에 실패했습니다. Supabase 설정을 확인해 주세요.", true);
            return false;
        }

        if (isAdmin !== true) {
            alert("관리자만 접근할 수 있습니다.");
            location.replace("index.html");
            return false;
        }

        adminContent.classList.remove("hidden");
        showStatus("관리자 인증이 완료되었습니다.");

        return true;

    } catch (error) {
        console.error(error);
        showStatus("관리자 페이지를 불러오는 중 오류가 발생했습니다.", true);
        return false;
    }
}


// =========================================
// 5. 게시글 목록 불러오기
// =========================================

async function loadAdminPosts() {
    adminPostList.innerHTML = `
        <tr>
            <td colspan="5" class="empty-message">게시글을 불러오는 중입니다.</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("board_posts")
        .select("id, user_id, author, title, category, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("게시글 조회 오류:", error);

        adminPostList.innerHTML = `
            <tr>
                <td colspan="5" class="empty-message">게시글 조회에 실패했습니다.</td>
            </tr>
        `;

        showStatus("게시글 조회에 실패했습니다: " + error.message, true);
        return;
    }

    postTotal.textContent = data.length;

    if (data.length === 0) {
        adminPostList.innerHTML = `
            <tr>
                <td colspan="5" class="empty-message">등록된 게시글이 없습니다.</td>
            </tr>
        `;
        return;
    }

    adminPostList.innerHTML = data.map(post => `
        <tr>
            <td class="content-cell">${escapeHTML(post.title)}</td>
            <td>${escapeHTML(post.author)}</td>
            <td>${escapeHTML(post.category)}</td>
            <td>${escapeHTML(formatDate(post.created_at))}</td>
            <td>
                <button
                    type="button"
                    class="button button-danger"
                    data-delete-post="${escapeHTML(post.id)}"
                >
                    삭제
                </button>
            </td>
        </tr>
    `).join("");
}


// =========================================
// 6. 게시글 삭제
// =========================================

async function deleteAdminPost(postId) {
    const confirmed = confirm(
        "정말 이 게시글을 삭제하시겠습니까?\n삭제 후에는 복구할 수 없습니다."
    );

    if (!confirmed) return;

    const { error } = await supabaseClient
        .from("board_posts")
        .delete()
        .eq("id", postId);

    if (error) {
        console.error("게시글 삭제 오류:", error);
        alert("게시글 삭제에 실패했습니다.\n" + error.message);
        return;
    }

    alert("게시글이 삭제되었습니다.");

    await loadAdminPosts();
    await loadAdminComments();
}


// =========================================
// 7. 댓글 및 답글 목록 불러오기
// =========================================

async function loadAdminComments() {
    adminCommentList.innerHTML = `
        <tr>
            <td colspan="5" class="empty-message">댓글을 불러오는 중입니다.</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("board_comments")
        .select("id, post_id, parent_id, user_id, author, content, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("댓글 조회 오류:", error);

        adminCommentList.innerHTML = `
            <tr>
                <td colspan="5" class="empty-message">댓글 조회에 실패했습니다.</td>
            </tr>
        `;

        showStatus("댓글 조회에 실패했습니다: " + error.message, true);
        return;
    }

    commentTotal.textContent = data.length;

    if (data.length === 0) {
        adminCommentList.innerHTML = `
            <tr>
                <td colspan="5" class="empty-message">등록된 댓글이 없습니다.</td>
            </tr>
        `;
        return;
    }

    adminCommentList.innerHTML = data.map(comment => `
        <tr>
            <td>${escapeHTML(comment.author)}</td>
            <td class="content-cell">${escapeHTML(comment.content)}</td>
            <td>${comment.parent_id ? "답글" : "댓글"}</td>
            <td>${escapeHTML(formatDate(comment.created_at))}</td>
            <td>
                <button
                    type="button"
                    class="button button-danger"
                    data-delete-comment="${escapeHTML(comment.id)}"
                >
                    삭제
                </button>
            </td>
        </tr>
    `).join("");
}


// =========================================
// 8. 댓글 및 답글 삭제
// =========================================

async function deleteAdminComment(commentId) {
    const confirmed = confirm(
        "정말 이 댓글 또는 답글을 삭제하시겠습니까?"
    );

    if (!confirmed) return;

    const { error } = await supabaseClient
        .from("board_comments")
        .delete()
        .eq("id", commentId);

    if (error) {
        console.error("댓글 삭제 오류:", error);
        alert("댓글 삭제에 실패했습니다.\n" + error.message);
        return;
    }

    alert("댓글이 삭제되었습니다.");

    await loadAdminComments();
}


// =========================================
// 9. 삭제 버튼 이벤트 연결
// =========================================

adminPostList.addEventListener("click", function(event) {
    const button = event.target.closest("[data-delete-post]");

    if (!button) return;

    const postId = button.dataset.deletePost;

    deleteAdminPost(postId);
});


adminCommentList.addEventListener("click", function(event) {
    const button = event.target.closest("[data-delete-comment]");

    if (!button) return;

    const commentId = button.dataset.deleteComment;

    deleteAdminComment(commentId);
});


// =========================================
// 10. 새로고침 버튼
// =========================================

refreshPostsButton.addEventListener("click", loadAdminPosts);

refreshCommentsButton.addEventListener("click", loadAdminComments);


// =========================================
// 11. 로그아웃
// =========================================

logoutButton.addEventListener("click", async function() {
    const confirmed = confirm("로그아웃하시겠습니까?");

    if (!confirmed) return;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("로그아웃에 실패했습니다: " + error.message);
        return;
    }

    location.replace("index.html");
});


// =========================================
// 12. 관리자 페이지 시작
// =========================================

async function initAdminPage() {
    const isAdmin = await checkAdmin();

    if (!isAdmin) return;

    await loadAdminPosts();
    await loadAdminComments();
}

initAdminPage();
