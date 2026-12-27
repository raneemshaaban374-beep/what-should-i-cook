// What Should I Cook?
// 1. Helpers  2. Screens  3. Router (decides which screen to show)

const API = "https://www.themealdb.com/api/json/v1/1/";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const app = document.getElementById("app"); // every screen is drawn in here
const burger = document.getElementById("burger");
const menu = document.getElementById("menu");
let lastSearch = "";
let timer;

/* ---------- 1. Helpers ---------- */

// Short way to find an element by its id
function get(id) {
  return document.getElementById(id);
}

// Read a list from local storage (empty list if there is nothing)
function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch (error) {
    return [];
  }
}

// Save a list to local storage
function save(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (error) {
    alert("Your browser could not save this.");
  }
}

// Make text safe before putting it inside HTML
function clean(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Ask the API for meals
async function getMeals(path) {
  const response = await fetch(API + path);
  if (!response.ok) throw new Error("Request failed");
  const data = await response.json();
  return data.meals || [];
}

// Turn a list of meals into recipe cards
function cards(meals) {
  let html = "";
  for (const meal of meals) {
    html += `<a class="card" href="#meal-${clean(meal.idMeal)}">
      <img src="${clean(meal.strMealThumb)}" alt="">
      <h3>${clean(meal.strMeal)}</h3>
    </a>`;
  }
  return html;
}

// The API stores ingredients as strIngredient1 ... strIngredient20
function getIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const name = (meal["strIngredient" + i] || "").trim();
    const amount = (meal["strMeasure" + i] || "").trim();
    if (name) list.push({ name: name.toLowerCase(), amount: amount });
  }
  return list;
}

// Split the instructions into short steps
function getSteps(text) {
  const parts = String(text || "").split(/\n+|\. /);
  const steps = [];
  for (let part of parts) {
    part = part.trim();
    if (part.length > 8) steps.push(part.endsWith(".") ? part : part + ".");
  }
  return steps;
}

/* ---------- 2. Screens ---------- */

// Show search results on the home screen
async function showResults(path, title) {
  const status = get("status");
  const results = get("results");
  status.textContent = "Loading...";
  results.innerHTML = "";
  try {
    const meals = await getMeals(path);
    results.innerHTML = cards(meals);
    status.textContent = meals.length ? title : "No recipes found. Try another choice.";
    status.scrollIntoView();
  } catch (error) {
    status.textContent = "Couldn't load recipes. Check your internet and try again.";
  }
}

function home() {
  let areas = "";
  for (const area of ["American", "British", "Chinese", "French", "Greek", "Indian", "Italian", "Japanese", "Mexican", "Moroccan", "Thai", "Turkish"]) {
    areas += `<option>${area}</option>`;
  }
  let chips = "";
  for (const name of ["Chicken", "Pasta", "Seafood", "Vegetarian", "Breakfast", "Dessert"]) {
    chips += `<button class="chip">${name}</button>`;
  }
  const recent = load("recent");

  app.innerHTML = `
    <section class="hero">
      <div>
        <h1>Find a recipe for what you already have</h1>
        <p>Enter one ingredient and get dishes you can cook with it.</p>
        <form class="row" id="byIngredient">
          <input id="q" aria-label="Ingredient" placeholder="For example, chicken" value="${clean(lastSearch)}" required>
          <button class="lime">Find recipes</button>
          <button type="button" class="pink" id="random">Random recipe</button>
        </form>
      </div>
      <figure id="featured"></figure>
    </section>
    <h2>Search by dish name</h2>
    <form class="row" id="byName">
      <input id="dish" aria-label="Dish name" placeholder="For example, lasagna" required>
      <button class="lime">Search</button>
    </form>
    <h2>Browse by cuisine</h2>
    <div class="row"><select id="area" aria-label="Cuisine"><option value="">Choose a cuisine</option>${areas}</select></div>
    <h2>Browse by category</h2>
    <div class="row">${chips}</div>
    <p id="status" role="status"></p>
    <div class="grid" id="results"></div>
    ${recent.length ? `<h2>Recently viewed</h2><div class="grid">${cards(recent)}</div>` : ""}`;

  get("byIngredient").onsubmit = function (event) {
    event.preventDefault(); // stop the page from reloading
    lastSearch = get("q").value.trim();
    showResults("filter.php?i=" + encodeURIComponent(lastSearch), "Recipes with " + lastSearch);
  };
  get("byName").onsubmit = function (event) {
    event.preventDefault();
    const name = get("dish").value.trim();
    showResults("search.php?s=" + encodeURIComponent(name), "Results for " + name);
  };
  get("area").onchange = function () {
    const area = get("area").value;
    if (area) showResults("filter.php?a=" + area, area + " recipes");
  };
  for (const chip of document.querySelectorAll(".chip")) {
    chip.onclick = function () {
      showResults("filter.php?c=" + chip.textContent, chip.textContent + " recipes");
    };
  }
  get("random").onclick = async function () {
    try {
      const meals = await getMeals("random.php");
      location.hash = "meal-" + meals[0].idMeal;
    } catch (error) {
      get("status").textContent = "Couldn't load a recipe. Try again.";
    }
  };
  showFeatured();
  if (lastSearch) showResults("filter.php?i=" + encodeURIComponent(lastSearch), "Recipes with " + lastSearch);
}

// The picture beside the hero title
async function showFeatured() {
  try {
    const meal = (await getMeals("random.php"))[0];
    const box = get("featured");
    if (!box) return; // the user already left the home screen
    box.innerHTML = `<a href="#meal-${clean(meal.idMeal)}">
      <img src="${clean(meal.strMealThumb)}" alt="">
      <figcaption>Today's pick: ${clean(meal.strMeal)}</figcaption></a>`;
  } catch (error) {
    // no picture is fine
  }
}

async function recipe(id) {
  app.innerHTML = "<p>Loading...</p>";
  const address = location.hash;
  let meal;
  try {
    meal = (await getMeals("lookup.php?i=" + encodeURIComponent(id)))[0];
  } catch (error) {
    meal = null;
  }
  if (location.hash !== address) return; // the user moved on while we waited
  if (!meal) {
    app.innerHTML = "<p>Couldn't load this recipe. Refresh to try again.</p>";
    return;
  }

  const ingredients = getIngredients(meal);
  const steps = getSteps(meal.strInstructions);
  const small = { idMeal: meal.idMeal, strMeal: meal.strMeal, strMealThumb: meal.strMealThumb };

  let ingredientHtml = "";
  for (const item of ingredients) {
    const text = (item.amount + " " + item.name).trim();
    ingredientHtml += `<li>${clean(text)}<button class="add" value="${clean(text)}">Add to list</button></li>`;
  }
  let stepHtml = "";
  for (const step of steps) stepHtml += `<li>${clean(step)}</li>`;
  let dayHtml = "";
  for (const day of DAYS) dayHtml += `<option>${day}</option>`;

  app.innerHTML = `<article class="detail">
    <h1>${clean(meal.strMeal)}</h1>
    <img src="${clean(meal.strMealThumb)}" alt="${clean(meal.strMeal)}">
    <div class="row">
      <button id="fave"></button>
      <button id="share">Share</button>
      <select id="day" aria-label="Add to meal plan"><option value="">Add to meal plan</option>${dayHtml}</select>
    </div>
    <p id="msg" role="status"></p>
    <h2>Ingredients</h2>
    <ul>${ingredientHtml}</ul>
    <h2>My notes</h2>
    <textarea id="note" rows="3" aria-label="My notes" placeholder="For example, less salt next time"></textarea>
    <h2>Steps</h2>
    <div class="row"><button class="lime" id="cook">Start cook mode</button></div>
    <ol class="steps">${stepHtml}</ol>
  </article>`;

  // Recently viewed: newest first, keep 4
  const recent = load("recent").filter(item => item.idMeal !== meal.idMeal);
  recent.unshift(small);
  save("recent", recent.slice(0, 4));

  // Favorites
  function isFave() {
    return load("faves").some(item => item.idMeal === meal.idMeal);
  }
  function updateFaveButton() {
    get("fave").textContent = isFave() ? "Remove from favorites" : "Save to favorites";
  }
  updateFaveButton();
  get("fave").onclick = function () {
    let faves = load("faves");
    if (isFave()) faves = faves.filter(item => item.idMeal !== meal.idMeal);
    else faves.push(small);
    save("faves", faves);
    updateFaveButton();
  };

  // Shopping list buttons
  for (const button of document.querySelectorAll(".add")) {
    button.onclick = function () {
      const list = load("list");
      if (!list.includes(button.value)) list.push(button.value);
      save("list", list);
      button.textContent = "Added";
    };
  }

  // Notes
  const saved = load("notes").find(item => item.id === meal.idMeal);
  get("note").value = saved ? saved.text : "";
  get("note").oninput = function () {
    const notes = load("notes").filter(item => item.id !== meal.idMeal);
    notes.push({ id: meal.idMeal, text: get("note").value });
    save("notes", notes);
  };

  // Meal plan: one recipe per day
  get("day").onchange = function () {
    const day = get("day").value;
    if (!day) return;
    const plan = load("plan").filter(item => item.day !== day);
    plan.push({ day: day, idMeal: meal.idMeal, strMeal: meal.strMeal });
    save("plan", plan);
    get("msg").textContent = "Added to " + day + ".";
  };

  get("share").onclick = async function () {
    const link = location.protocol.startsWith("http") ? location.href : "";
    const text = meal.strMeal + " " + link;
    try {
      if (navigator.share) {
        await navigator.share({ title: meal.strMeal, text: text });
      } else {
        await navigator.clipboard.writeText(text);
        get("msg").textContent = "Copied.";
      }
    } catch (error) {
      get("msg").textContent = "Not shared.";
    }
  };

  get("cook").onclick = function () {
    cookMode(meal.strMeal, steps, 0);
  };
}

// Show one step at a time. n is the step number, starting at 0
function cookMode(title, steps, n) {
  clearInterval(timer);
  if (!steps.length) return;
  const found = steps[n].match(/(\d+) ?min/i);
  app.innerHTML = `<section class="cook">
    <h2>${clean(title)}</h2>
    <p>Step ${n + 1} of ${steps.length}</p>
    <progress max="${steps.length}" value="${n + 1}"></progress>
    <p class="big">${clean(steps[n])}</p>
    <div class="row">
      <input id="mins" type="number" min="1" value="${found ? found[1] : 5}" aria-label="Timer minutes">
      <button id="start">Start timer</button>
      <strong id="clock" role="status"></strong>
    </div>
    <div class="row">
      <button id="back">Back</button>
      <button class="lime" id="next">${n === steps.length - 1 ? "Finish" : "Next step"}</button>
    </div>
  </section>`;

  get("start").onclick = function () {
    clearInterval(timer);
    const end = Date.now() + get("mins").value * 60000;
    function tick() {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      const seconds = String(left % 60).padStart(2, "0");
      get("clock").textContent = left ? Math.floor(left / 60) + ":" + seconds : "Time is up";
      if (!left) clearInterval(timer);
    }
    tick();
    timer = setInterval(tick, 500);
  };
  get("back").disabled = n === 0;
  get("back").onclick = function () {
    cookMode(title, steps, n - 1);
  };
  get("next").onclick = function () {
    if (n === steps.length - 1) route();
    else cookMode(title, steps, n + 1);
  };
}

// Does a recipe ingredient match something in the fridge? "eggs" matches "egg"
function matches(ingredient, mine) {
  return ingredient.includes(mine.replace(/s$/, ""));
}

async function fridge() {
  const mine = load("fridge");
  let buttons = "";
  for (const item of mine) buttons += `<button class="remove" value="${clean(item)}">${clean(item)} (remove)</button>`;
  app.innerHTML = `<h1>My fridge</h1>
    <form class="row" id="addForm">
      <input id="item" aria-label="Ingredient" placeholder="Add an ingredient, like eggs" required>
      <button class="lime">Add</button>
    </form>
    <div class="row">${buttons}</div>
    <p id="status" role="status">${mine.length ? "Checking your ingredients..." : "Your fridge is empty. Add what you have."}</p>
    <div class="grid" id="results"></div>`;

  get("addForm").onsubmit = function (event) {
    event.preventDefault();
    const item = get("item").value.trim().toLowerCase();
    if (item && !mine.includes(item)) {
      mine.push(item);
      save("fridge", mine);
    }
    fridge();
  };
  for (const button of document.querySelectorAll(".remove")) {
    button.onclick = function () {
      save("fridge", mine.filter(item => item !== button.value));
      fridge();
    };
  }
  if (!mine.length) return;

  const status = get("status");
  try {
    // Step 1: count how many of my ingredients each meal uses
    const count = {};
    for (const item of mine) {
      const meals = await getMeals("filter.php?i=" + encodeURIComponent(item.replaceAll(" ", "_")));
      for (const meal of meals) count[meal.idMeal] = (count[meal.idMeal] || 0) + 1;
    }
    // Step 2: get the full recipe for the 12 best
    const best = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 12);
    const found = [];
    for (const id of best) {
      const meal = (await getMeals("lookup.php?i=" + id))[0];
      if (!meal) continue;
      const all = getIngredients(meal);
      const missing = all.filter(part => !mine.some(item => matches(part.name, item))).map(part => part.name);
      found.push({ meal: meal, have: all.length - missing.length, total: all.length, missing: missing });
    }
    if (!status.isConnected) return;
    // Step 3: most matches first, then fewest missing
    found.sort((a, b) => b.have - a.have || a.missing.length - b.missing.length);
    let html = "";
    for (const result of found) {
      html += `<a class="card" href="#meal-${clean(result.meal.idMeal)}">
        <img src="${clean(result.meal.strMealThumb)}" alt="">
        <h3>${clean(result.meal.strMeal)}</h3>
        <p>You have ${result.have} of ${result.total}</p>
        <p>${result.missing.length ? "Missing: " + clean(result.missing.join(", ")) : "You have everything!"}</p>
      </a>`;
    }
    get("results").innerHTML = html;
    status.textContent = found.length ? "Best matches first." : "No matches. Try a simpler word.";
  } catch (error) {
    status.textContent = "Couldn't check recipes. Check your internet.";
  }
}

function planner() {
  const plan = load("plan");
  let rows = "";
  for (const day of DAYS) {
    const item = plan.find(entry => entry.day === day);
    if (item) {
      rows += `<li><span><strong>${day}</strong><br><a href="#meal-${clean(item.idMeal)}">${clean(item.strMeal)}</a></span><button class="remove" value="${day}">Remove</button></li>`;
    } else {
      rows += `<li><span><strong>${day}</strong><br>Nothing planned</span></li>`;
    }
  }
  app.innerHTML = `<h1>Meal planner</h1>
    <p>Open a recipe and choose a day to add it.</p>
    <ul>${rows}</ul>
    <div class="row"><button class="lime" id="build">Add week to shopping list</button></div>
    <p id="msg" role="status"></p>`;

  for (const button of document.querySelectorAll(".remove")) {
    button.onclick = function () {
      save("plan", plan.filter(entry => entry.day !== button.value));
      planner();
    };
  }
  get("build").disabled = plan.length === 0;
  get("build").onclick = async function () {
    get("msg").textContent = "Building your list...";
    try {
      // Group the amounts by ingredient name
      const totals = {};
      for (const entry of plan) {
        const meal = (await getMeals("lookup.php?i=" + entry.idMeal))[0];
        for (const part of getIngredients(meal)) {
          if (!totals[part.name]) totals[part.name] = [];
          totals[part.name].push(part.amount || "some");
        }
      }
      // Remove older planner lines for the same ingredients, then add new ones
      let list = load("list").filter(line => !Object.keys(totals).some(name => line.startsWith(name + " (")));
      for (const name in totals) list.push(`${name} (${totals[name].join(" + ")})`);
      save("list", list);
      location.hash = "list";
    } catch (error) {
      get("msg").textContent = "Couldn't build the list. Check your internet.";
    }
  };
}

function favorites() {
  const faves = load("faves");
  app.innerHTML = `<h1>Favorites</h1>
    ${faves.length ? "" : "<p>No favorites yet. Open a recipe and save it.</p>"}
    <div class="grid">${cards(faves)}</div>`;
}

function shopping() {
  const list = load("list");
  let rows = "";
  for (const line of list) rows += `<li>${clean(line)}<button class="remove" value="${clean(line)}">Remove</button></li>`;
  app.innerHTML = `<h1>Shopping list</h1>
    ${list.length ? "" : "<p>Your list is empty. Add ingredients from any recipe.</p>"}
    <ul>${rows}</ul>`;
  for (const button of document.querySelectorAll(".remove")) {
    button.onclick = function () {
      save("list", list.filter(line => line !== button.value));
      shopping();
    };
  }
}

/* ---------- 3. Menu and router ---------- */

function setMenu(open) {
  menu.classList.toggle("open", open);
  burger.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
}
burger.onclick = function () {
  setMenu(!menu.classList.contains("open"));
};
menu.onclick = function () {
  setMenu(false);
};

// The part after # in the address says which screen to show
function route() {
  clearInterval(timer);
  setMenu(false);
  const page = location.hash.slice(1);
  if (page.startsWith("meal-")) recipe(page.slice(5));
  else if (page === "fridge") fridge();
  else if (page === "planner") planner();
  else if (page === "favorites") favorites();
  else if (page === "list") shopping();
  else home();
  scrollTo(0, 0);
}
window.onhashchange = route;
route();
