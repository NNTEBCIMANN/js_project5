(() => {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const showMessage = (welcome, message, isError = true) => {
    let feedback = welcome.querySelector("[data-auth-feedback]");
    if (!feedback) {
      feedback = document.createElement("p");
      feedback.dataset.authFeedback = "true";
      feedback.style.fontFamily = "SR, sans-serif";
      feedback.style.fontSize = "14px";
      feedback.style.lineHeight = "1.5";
      welcome.insertBefore(feedback, welcome.querySelector("button"));
    }
    feedback.textContent = message;
    feedback.style.color = isError ? "#a12828" : "#526b4f";
    feedback.setAttribute("role", isError ? "alert" : "status");
  };

  const getInput = (welcome, id) => welcome.querySelector(`input#${id}`);

  const initializeHeader = async () => {
    const loginLink = document.querySelector("header > div:last-child button:first-child a");
    if (!loginLink) return;

    try {
      const response = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!response.ok) return;
      const { user } = await response.json();
      if (!user) return;

      loginLink.textContent = "My Kitchen";
      loginLink.href = "/pages/profile.html";

      const profileName = document.querySelector("#profile #pp > div h2");
      if (profileName) profileName.textContent = user.full_name;
    } catch {
      // Keep the signed-out header if the session endpoint is unavailable.
    }
  };

  const sendAuthRequest = async (endpoint, data) => {
    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(data),
      });
    } catch {
      throw new Error("Could not reach the Foodie server. Start it with `node server.js` and open http://127.0.0.1:3000.");
    }

    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error("The auth API did not return JSON. Start the site with `node server.js` and open http://127.0.0.1:3000 instead of using a static preview server.");
    }
    if (!response.ok) throw new Error(result.error || "The request could not be completed.");
    return result;
  };

  const initializeLogin = () => {
    const page = document.querySelector("#logIn");
    if (!page) return;

    const welcome = page.querySelector("#welcome");
    const emailInput = getInput(welcome, "email");
    const passwordInput = getInput(welcome, "pass");
    const rememberInput = getInput(welcome, "chb");
    const login = async () => {
      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;

      if (!email || !password) {
        showMessage(welcome, "Enter your email address and password.");
        return;
      }
      if (!EMAIL_PATTERN.test(email)) {
        showMessage(welcome, "Enter a valid email address.");
        return;
      }

      try {
        await sendAuthRequest("/api/auth/login", {
          email,
          password,
          remember: rememberInput.checked,
        });
        window.location.href = "../index.html";
      } catch (error) {
        showMessage(welcome, error.message);
      }
    };

    welcome.querySelector("button").addEventListener("click", login);
    [emailInput, passwordInput].forEach((input) =>
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") login();
      }),
    );

    welcome.querySelector("#chk a")?.addEventListener("click", (event) => {
      event.preventDefault();
      showMessage(welcome, "Password recovery is not available yet.", false);
    });
  };

  const initializeRegistration = () => {
    const page = document.querySelector("#reg");
    if (!page) return;

    const welcome = page.querySelector("#welcome");
    const nameInput = getInput(welcome, "text");
    const emailInput = getInput(welcome, "email");
    const passwordInput = getInput(welcome, "pass");
    const confirmInput = getInput(welcome, "passAgain");
    const termsInput = getInput(welcome, "chb");

    const register = async () => {
      const fullName = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;
      const confirmation = confirmInput.value;

      if (!fullName || !email || !password || !confirmation) {
        showMessage(welcome, "Complete all required fields.");
        return;
      }
      if (!EMAIL_PATTERN.test(email)) {
        showMessage(welcome, "Enter a valid email address.");
        return;
      }
      if (password.length < 8 || !/\d/.test(password)) {
        showMessage(welcome, "Use at least 8 characters and include a number.");
        return;
      }
      if (password !== confirmation) {
        showMessage(welcome, "The passwords do not match.");
        return;
      }
      if (!termsInput.checked) {
        showMessage(welcome, "Agree to the Terms of use and Privacy policy to continue.");
        return;
      }

      try {
        await sendAuthRequest("/api/auth/register", {
          full_name: fullName,
          email,
          password,
          accepted_terms: termsInput.checked,
        });
        window.location.href = "logIn.html";
      } catch (error) {
        showMessage(welcome, error.message);
      }
    };

    welcome.querySelector("button").addEventListener("click", register);
    [nameInput, emailInput, passwordInput, confirmInput].forEach((input) =>
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") register();
      }),
    );
  };

  const initializeExplore = () => {
    const page = document.querySelector("#explore");
    if (!page) return;

    const searchInput = page.querySelector("#srch");
    const categoryLinks = [...page.querySelectorAll("#search > div a")];
    const sortSelect = page.querySelector("#sort select");
    const resultLabel = page.querySelector("#sort > p");
    const cardsContainer = page.querySelector("#allCards");
    const pagination = page.querySelector("#pages");
    const categorySlugs = {
      "all recipes": "",
      breakfast: "breakfast",
      lunch: "lunch",
      dinner: "dinner",
      vegetarian: "vegetarian",
      desserts: "desserts",
      "quick & easy": "quick-easy",
    };
    let activeCategory = new URLSearchParams(window.location.search).get("category") || "";
    let currentPage = 1;
    let requestSequence = 0;
    let searchTimer;
    const savedRecipeIds = new Set();

    const showMessage = (message) => {
      cardsContainer.replaceChildren();
      const item = document.createElement("p");
      item.className = "explore-message";
      item.textContent = message;
      cardsContainer.append(item);
    };

    const makeRecipeCard = (recipe) => {
      const card = document.createElement("article");
      card.className = "cards";

      const image = document.createElement("img");
      image.src = recipe.cover_image || "/images/Recipe photo.png";
      image.alt = recipe.title;
      image.addEventListener("error", () => {
        image.src = "/images/Recipe photo.png";
      }, { once: true });
      card.append(image);

      const tagRow = document.createElement("div");
      const category = document.createElement("p");
      category.textContent = recipe.category_name || "RECIPE";
      tagRow.append(category);

      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.className = "save-recipe";
      saveButton.dataset.saveRecipe = String(recipe.id);
      saveButton.setAttribute("aria-label", "Save recipe");
      saveButton.setAttribute("aria-pressed", String(savedRecipeIds.has(recipe.id)));
      const heart = document.createElement("img");
      heart.src = "/images/heart.png";
      heart.alt = "";
      heart.className = "brokens";
      saveButton.append(heart);
      tagRow.append(saveButton);
      card.append(tagRow);

      const title = document.createElement("h3");
      const titleLink = document.createElement("a");
      titleLink.href = `/pages/recipe.html?id=${encodeURIComponent(recipe.id)}`;
      titleLink.textContent = recipe.title;
      title.append(titleLink);
      card.append(title);

      const author = document.createElement("p");
      author.textContent = `By ${recipe.author_name || "Foodie cook"}`;
      card.append(author);

      const metaRow = document.createElement("div");
      const time = document.createElement("div");
      const clock = document.createElement("img");
      clock.src = "/images/clock.png";
      clock.alt = "";
      const timeText = document.createElement("p");
      const totalMinutes = (Number(recipe.prep_time) || 0) + (Number(recipe.cooking_time) || 0);
      timeText.textContent = totalMinutes ? `${totalMinutes} min · ${recipe.difficulty || "Easy"}` : (recipe.difficulty || "Time not set");
      time.append(clock, timeText);

      const rating = document.createElement("div");
      const star = document.createElement("img");
      star.src = "/images/star.png";
      star.alt = "Rating";
      star.className = "brokens";
      const ratingText = document.createElement("p");
      ratingText.textContent = Number(recipe.rating || 0).toFixed(1);
      rating.append(star, ratingText);
      metaRow.append(time, rating);
      card.append(metaRow);
      return card;
    };

    const renderPagination = (pageNumber, pageCount) => {
      pagination.replaceChildren();
      if (pageCount <= 1) return;

      const addPageButton = (label, targetPage, options = {}) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btns";
        button.textContent = label;
        button.disabled = Boolean(options.disabled);
        if (options.ariaLabel) button.setAttribute("aria-label", options.ariaLabel);
        if (options.active) {
          button.classList.add("is-active");
          button.id = "frst";
          button.setAttribute("aria-current", "page");
        }
        button.addEventListener("click", () => {
          currentPage = targetPage;
          loadRecipes();
          page.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        pagination.append(button);
      };

      const compact = window.innerWidth <= 420;
      addPageButton(compact ? "‹" : "← Previous", pageNumber - 1, {
        disabled: pageNumber === 1,
        ariaLabel: "Previous page",
      });
      const visiblePages = compact ? 3 : 5;
      const halfWindow = Math.floor(visiblePages / 2);
      const firstPage = Math.max(1, Math.min(pageNumber - halfWindow, pageCount - visiblePages + 1));
      const lastPage = Math.min(pageCount, firstPage + visiblePages - 1);
      for (let number = firstPage; number <= lastPage; number += 1) {
        addPageButton(String(number), number, { active: number === pageNumber });
      }
      addPageButton(compact ? "›" : "Next →", pageNumber + 1, {
        disabled: pageNumber === pageCount,
        ariaLabel: "Next page",
      });
    };

    const loadRecipes = async () => {
      const thisRequest = ++requestSequence;
      resultLabel.textContent = "Loading recipes…";
      const query = new URLSearchParams({
        page: String(currentPage),
        limit: "9",
        sort: sortSelect.value || "popular",
      });
      if (searchInput.value.trim()) query.set("search", searchInput.value.trim());
      if (activeCategory) query.set("category", activeCategory);

      try {
        const response = await fetch(`/api/recipes?${query}`, { credentials: "same-origin" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load recipes.");
        if (thisRequest !== requestSequence) return;

        savedRecipeIds.clear();
        const savedResponse = await fetch("/api/users/me/saved-recipes", { credentials: "same-origin" });
        if (savedResponse.ok) {
          const savedResult = await savedResponse.json();
          savedResult.recipes.forEach((recipe) => savedRecipeIds.add(recipe.id));
        }
        if (thisRequest !== requestSequence) return;

        const recipes = result.recipes || [];
        cardsContainer.replaceChildren();
        if (!recipes.length) {
          showMessage("No recipes match your search yet. Try another search or category.");
        } else {
          for (let start = 0; start < recipes.length; start += 3) {
            const row = document.createElement("div");
            recipes.slice(start, start + 3).forEach((recipe) => row.append(makeRecipeCard(recipe)));
            cardsContainer.append(row);
          }
        }

        const total = result.pagination?.total || 0;
        resultLabel.textContent = `Showing ${total} delicious recipe${total === 1 ? "" : "s"}`;
        renderPagination(result.pagination?.page || 1, result.pagination?.pages || 0);
        categoryLinks.forEach((link) => {
          const slug = categorySlugs[link.textContent.trim().toLowerCase()];
          const selected = slug === activeCategory;
          link.classList.toggle("is-active", selected);
          if (selected) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      } catch (error) {
        if (thisRequest !== requestSequence) return;
        resultLabel.textContent = "Recipes could not be loaded";
        showMessage(error.message);
        pagination.replaceChildren();
      }
    };

    cardsContainer.replaceChildren();
    resultLabel.setAttribute("aria-live", "polite");
    categoryLinks.forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        activeCategory = categorySlugs[link.textContent.trim().toLowerCase()] ?? "";
        currentPage = 1;
        loadRecipes();
      });
    });
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        currentPage = 1;
        loadRecipes();
      }, 250);
    });
    sortSelect.addEventListener("change", () => {
      currentPage = 1;
      loadRecipes();
    });
    cardsContainer.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-save-recipe]");
      if (!button) return;
      event.preventDefault();
      const recipeId = Number(button.dataset.saveRecipe);
      const wasSaved = savedRecipeIds.has(recipeId);
      button.disabled = true;
      try {
        const response = await fetch(`/api/recipes/${recipeId}/save`, {
          method: wasSaved ? "DELETE" : "POST",
          credentials: "same-origin",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not update saved recipes.");
        if (wasSaved) savedRecipeIds.delete(recipeId);
        else savedRecipeIds.add(recipeId);
        button.setAttribute("aria-pressed", String(!wasSaved));
        button.setAttribute("aria-label", wasSaved ? "Save recipe" : "Remove saved recipe");
        resultLabel.textContent = wasSaved ? "Recipe removed from your saved recipes." : "Recipe saved to your kitchen.";
      } catch (error) {
        resultLabel.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });

    loadRecipes();
  };

  initializeHeader();
  initializeLogin();
  initializeRegistration();
  initializeExplore();
})();
