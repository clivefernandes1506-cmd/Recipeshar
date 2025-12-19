document.addEventListener("DOMContentLoaded", () => {

let ME = null; // logged-in user

// ---------------- AUTH MENU ----------------
function updateCorner() {
  document.getElementById("do-logout").style.display = ME ? "block" : "none";
  document.getElementById("show-login").style.display = ME ? "none" : "block";
  document.getElementById("show-register").style.display = ME ? "none" : "block";
}

document.getElementById("corner-btn").onclick = () => {
  const m = document.getElementById("corner-menu");
  m.style.display = m.style.display === "none" ? "flex" : "none";
  updateCorner();
};

// ---------------- SHOW REGISTER (FIXED) ----------------
document.getElementById("show-register").onclick = () => {
  document.getElementById("register-card").style.display = "block";
  document.getElementById("login-card").style.display = "none";
};

// ---------------- REGISTER ----------------
document.getElementById("do-register").onclick = async () => {
  const username = document.getElementById("reg-user").value.trim();
  const password = document.getElementById("reg-pass").value.trim();

  if (!username || !password) return alert("Fill all fields");

  const res = await fetch("/m00991801/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();
  if (data.error) return alert(data.error);

  alert("Registered! Now login.");
  document.getElementById("register-card").style.display = "none";
  document.getElementById("login-card").style.display = "block";
};

// ---------------- LOGIN ----------------
document.getElementById("show-login").onclick = () => {
  document.getElementById("login-card").style.display = "block";
};

document.getElementById("do-login").onclick = async () => {
  const username = document.getElementById("login-user").value.trim();
  const password = document.getElementById("login-pass").value.trim();

  const res = await fetch("/m00991801/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();
  if (data.error) return alert(data.error);

  ME = data.user;
  alert("Login successful!");
  updateCorner();

  document.getElementById("login-card").style.display = "none";
};

// ---------------- LOGOUT ----------------
document.getElementById("do-logout").onclick = async () => {
  await fetch("/m00991801/login", { method: "DELETE" });
  ME = null;
  location.reload();
};

// ---------------- UPLOAD RECIPE BUTTON ----------------
const uploadBtn = document.getElementById("upload-btn");
const createCard = document.getElementById("create-card");
const loginCard = document.getElementById("login-card");
const registerCard = document.getElementById("register-card");
const cornerMenu = document.getElementById("corner-menu");

uploadBtn.onclick = () => {
  if (!ME) return alert("Login first!");

  createCard.style.display = "block";
  loginCard.style.display = "none";
  registerCard.style.display = "none";
  cornerMenu.style.display = "none";
};

// ---------------- IMAGE PREVIEW ----------------
document.getElementById("r-img").onchange = (e) => {
  const img = document.getElementById("img-prev");
  img.src = URL.createObjectURL(e.target.files[0]);
  img.style.display = "block";
};

// ---------------- POST RECIPE ----------------
document.getElementById("post-recipe").onclick = async () => {
  if (!ME) return alert("Login first!");

  const title = document.getElementById("r-title").value.trim();
  const ingredients = document.getElementById("r-ingredients").value.trim();
  let steps = document.getElementById("r-steps").value.trim();

  if (!title || !ingredients) return alert("Fill all recipe fields");
  if (!steps) steps = "No steps provided.";

  let image = null;
  const imgPrev = document.getElementById("img-prev");
  if (imgPrev.style.display !== "none") image = imgPrev.src;

  const res = await fetch("/m00991801/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, ingredients, steps, image })
  });

  const data = await res.json();
  if (data.error) return alert(data.error);

  alert("Recipe posted!");
  location.reload();
};

// ---------------- SEARCH USERS ----------------
document.getElementById("search-users").onkeypress = async (e) => {
  if (e.key !== "Enter") return;

  const q = e.target.value.trim();
  const res = await fetch("/m00991801/users?q=" + encodeURIComponent(q));
  const data = await res.json();

  renderUsers(data.users);
};

function renderUsers(list) {
  const ul = document.getElementById("users-list");
  ul.innerHTML = "";

  list.forEach((u) => {
    const li = document.createElement("li");

    li.innerHTML = `
      <span class="profile-link" data-user="${u.username}" style="cursor:pointer;color:#00e5ff;">
        @${u.username}
      </span>
      ${ME && ME.username !== u.username ? 
        `<button class="follow-btn" data-user="${u.username}" style="margin-left:10px;">Follow</button>` 
      : ""}
    `;

    ul.appendChild(li);
  });

  document.querySelectorAll(".profile-link").forEach((elem) => {
    elem.onclick = () => openProfile(elem.dataset.user);
  });

  document.querySelectorAll(".follow-btn").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      followUser(btn.dataset.user);
    };
  });
}

// ---------------- FOLLOW USER ----------------
async function followUser(target) {
  if (!ME) return alert("Login first!");

  const res = await fetch("/m00991801/follow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target })
  });

  const data = await res.json();
  if (data.error) return alert(data.error);

  alert("You are now following " + target);
}

// ---------------- SEARCH RECIPES ----------------
document.getElementById("search-recipes").onkeypress = async (e) => {
  if (e.key !== "Enter") return;

  const q = e.target.value.trim();
  const res = await fetch("/m00991801/posts?q=" + encodeURIComponent(q));
  const data = await res.json();

  renderRecipes(data.posts);
};

function renderRecipes(list) {
  const ul = document.getElementById("recipes-list");
  ul.innerHTML = "";

  list.forEach((r) => {
    const li = document.createElement("li");
    li.innerHTML = `
      ${r.image ? `<img src="${r.image}" style="max-width:70px;border-radius:6px"><br>` : ""}
      <strong>${r.title}</strong><br>
      <span>${r.ingredients}</span>
      <div class="small">${r.steps}</div>
    `;
    ul.appendChild(li);
  });
}

// ---------------- PROFILE PAGE ----------------
function openProfile(username) {
  document.body.innerHTML = `
    <div class="container">
      <h2 style="color:#00e5ff">@${username}'s Recipes</h2>
      <div id="profile-recipes"></div>
      <button id="back-btn" style="margin-top:12px;">← Back</button>
    </div>
  `;

  document.getElementById("back-btn").onclick = () => location.reload();

  fetch("/m00991801/posts?q=" + encodeURIComponent(username))
    .then((res) => res.json())
    .then((data) => {
      const container = document.getElementById("profile-recipes");
      const userRecipes = data.posts.filter((r) => r.username === username);

      if (userRecipes.length === 0) {
        container.innerHTML = "<p>No posts yet.</p>";
        return;
      }

      userRecipes.forEach((r) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          ${r.image ? `<img src="${r.image}" style="max-width:120px;border-radius:6px"><br>` : ""}
          <h3>${r.title}</h3>
          <p>${r.ingredients}</p>
          <div class="small">${r.steps}</div>
        `;
        container.appendChild(card);
      });
    });
}

// ---------------- FEED BUTTON ----------------
document.getElementById("feed-btn").onclick = async () => {
  if (!ME) return alert("Login first!");

  const res = await fetch("/m00991801/feed");
  const data = await res.json();

  renderRecipes(data.posts);
};

// ---------------- WEATHER BUTTON ----------------
document.getElementById("get-weather").onclick = async () => {
  const box = document.getElementById("weather-box");
  box.innerHTML = "Loading...";

  try {
    const res = await fetch("/m00991801/weather");
    const data = await res.json();

    if (!data.ok) {
      box.innerHTML = "Failed to load weather.";
      return;
    }

    const w = data.weather;

    box.innerHTML = `
      <strong>Temperature:</strong> ${w.temperature}°C<br>
      <strong>Wind Speed:</strong> ${w.windspeed} km/h<br>
      <strong>Weather Code:</strong> ${w.weathercode}
    `;
  } catch (err) {
    console.error(err);
    box.innerHTML = "Error loading weather.";
  }
};

// ---------------- AUTO LOGIN CHECK ----------------
(async () => {
  const res = await fetch("/m00991801/login");
  const data = await res.json();

  if (data.login) {
    ME = { username: data.username };
    updateCorner();
  }
})();

}); // END DOMContentLoaded
