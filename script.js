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

  const fetchRecipeJson = async (url) => {
    const response = await fetch(url, { credentials: "same-origin" });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("The recipe API is unavailable. Start the backend with `node server.js` and open http://127.0.0.1:3000 (VS Code Go Live serves static files only). ");
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load recipes.");
    return result;
  };

  const recipeDetailsUrl = (recipeId) => `pages/recipe.html?id=${encodeURIComponent(recipeId)}`;
  const seedRecipeIds = {
    "lemon ricotta pasta": 1,
    "mediterranean chickpea salad": 2,
    "lemon herb salmon": 3,
    "the perfect avocado toast": 4,
    "sunday morning pancakes": 5,
    "roasted tomato soup": 6,
    "brown butter cookies": 7,
    "garden lunch bowl": 8,
    "creamy spring rigatoni": 9,
  };

  const initializeHome = () => {
    const page = document.querySelector("#index");
    if (!page) return;

    const searchInput = page.querySelector("#gfInp");
    const searchForm = page.querySelector("#homeSearch");
    const searchRecipes = () => {
      const query = searchInput.value.trim();
      const destination = query
        ? `pages/explore.html?search=${encodeURIComponent(query)}`
        : "pages/explore.html";
      window.location.href = destination;
    };
    searchForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      searchRecipes();
    });
    searchInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        searchRecipes();
      }
    });
    const searchIcon = page.querySelector("#magGlass");
    if (searchIcon) {
      searchIcon.setAttribute("role", "button");
      searchIcon.setAttribute("tabindex", "0");
      searchIcon.setAttribute("aria-label", "Search recipes");
      searchIcon.style.cursor = "pointer";
      searchIcon.addEventListener("click", searchRecipes);
      searchIcon.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          searchRecipes();
        }
      });
    }
    const sections = [...page.querySelectorAll(":scope > #fresh")];
    const featuredLink = page.querySelector("#gfImg");
    if (featuredLink) featuredLink.href = recipeDetailsUrl(seedRecipeIds["lemon ricotta pasta"]);
    page.querySelectorAll(":scope > #fresh .cards").forEach((card) => {
      const heading = card.querySelector(":scope > h3");
      if (!heading) return;
      const recipeId = seedRecipeIds[heading.textContent.trim().toLowerCase()];
      if (!recipeId) return;
      card.href = recipeDetailsUrl(recipeId);
      card.dataset.recipeId = String(recipeId);
      card.setAttribute("aria-label", `Open ${heading.textContent.trim()}`);
    });
    const updateCards = (container, recipes) => {
      if (!container) return;
      let cards = [...container.querySelectorAll(":scope > .cards")];
      if (recipes.length && cards.length === 0) {
        const section = container.closest("#fresh");
        const template = [...(section?.querySelectorAll(":scope > div:nth-child(2) > a.cards") || [])][0];
        if (template) {
          cards = recipes.map(() => template.cloneNode(true));
          container.replaceChildren(...cards);
        }
      }
      cards.slice(recipes.length).forEach((card) => card.remove());
      recipes.forEach((recipe, index) => {
        const card = cards[index];
        if (!card) return;
        const image = card.querySelector(":scope > img");
        if (image) {
          image.src = recipe.cover_image || "/images/Recipe photo.png";
          image.alt = recipe.title;
        }
        const category = card.querySelector(":scope > div:first-of-type > p");
        if (category) category.textContent = (recipe.category_name || "RECIPE").toUpperCase();
        const heading = card.querySelector(":scope > h3");
        if (heading) heading.textContent = recipe.title;
        const author = card.querySelector(":scope > p");
        if (author) author.textContent = `By ${recipe.author_name || "Foodie cook"}`;
        const metadata = card.querySelector(":scope > div:last-child");
        const metadataText = metadata?.querySelector("div:first-child p");
        const totalTime = (Number(recipe.prep_time) || 0) + (Number(recipe.cooking_time) || 0);
        if (metadataText) metadataText.textContent = totalTime
          ? `${totalTime} min · ${recipe.difficulty || "Easy"}`
          : (recipe.difficulty || "Time not set");
        const ratingText = metadata?.querySelector("div:last-child p");
        if (ratingText) ratingText.textContent = Number(recipe.rating || 0).toFixed(1);

        card.dataset.recipeId = String(recipe.id);
        card.href = recipeDetailsUrl(recipe.id);
        card.setAttribute("aria-label", `Open ${recipe.title}`);
      });
    };
    const compareNewestFirst = (left, right) =>
      String(right.created_at || "").localeCompare(String(left.created_at || "")) || Number(right.id) - Number(left.id);
    const newestFirst = (recipes) => [...recipes].sort(compareNewestFirst);
    const mostViewedFirst = (recipes) => [...recipes].sort((left, right) =>
      Number(right.view_count || 0) - Number(left.view_count || 0) || compareNewestFirst(left, right));
    const setSectionStatus = (section, message = "") => {
      if (!section) return;
      let status = section.querySelector(":scope > div:first-child > div > [data-home-recipes-status]");
      if (!message) {
        status?.remove();
        return;
      }
      if (!status) {
        status = document.createElement("p");
        status.dataset.homeRecipesStatus = "true";
        status.setAttribute("role", "status");
        section.querySelector(":scope > div:first-child > div")?.append(status);
      }
      if (status) status.textContent = message;
    };

    const newestContainer = sections[0]?.querySelector(":scope > div:nth-child(2)");
    const mostViewedContainer = sections[1]?.querySelector(":scope > div:nth-child(2)");
    const liveRecipeError = "Live recipes could not be loaded. Start Foodie with its server launcher to see current community recipes.";

    const latestPromise = fetchRecipeJson("/api/recipes?sort=newest&limit=3&page=1")
      .then(({ recipes = [] }) => {
        const latestRecipes = newestFirst(recipes).slice(0, 3);
        if (!latestRecipes.length) {
          setSectionStatus(sections[0], "No published recipes yet.");
          updateCards(newestContainer, []);
          return [];
        }
        setSectionStatus(sections[0]);
        updateCards(newestContainer, latestRecipes);
        return latestRecipes;
      })
      .catch(() => {
        setSectionStatus(sections[0], liveRecipeError);
        updateCards(newestContainer, []);
        return [];
      });

    fetchRecipeJson("/api/recipes?sort=popular&limit=1&page=1")
      .then(({ recipes = [] }) => {
        const featured = mostViewedFirst(recipes)[0];
        if (!featured || !featuredLink) return;
        featuredLink.href = recipeDetailsUrl(featured.id);
        const image = featuredLink.querySelector("img");
        if (image) {
          image.src = featured.cover_image || "/images/Recipe photo.png";
          image.alt = featured.title;
        }
        const captions = featuredLink.querySelectorAll(".flex p");
        if (captions[0]) captions[0].textContent = featured.title;
        const minutes = (Number(featured.prep_time) || 0) + (Number(featured.cooking_time) || 0);
        if (captions[1]) captions[1].textContent = `${minutes || "-"} min - ${featured.difficulty || "Easy"}`;
      })
      .catch(() => {});

    latestPromise.then((latestRecipes) => {
      const query = new URLSearchParams({ sort: "popular", limit: "3", page: "1" });
      if (latestRecipes.length) query.set("exclude", latestRecipes.map((recipe) => recipe.id).join(","));
      return fetchRecipeJson(`/api/recipes?${query}`)
        .then(({ recipes = [] }) => {
          const mostViewedRecipes = mostViewedFirst(recipes).slice(0, 3);
          if (!mostViewedRecipes.length) {
            setSectionStatus(sections[1], "No other published recipes to feature yet.");
            updateCards(mostViewedContainer, []);
            return;
          }
          setSectionStatus(sections[1]);
          updateCards(mostViewedContainer, mostViewedRecipes);
        })
        .catch(() => {
          setSectionStatus(sections[1], liveRecipeError);
          updateCards(mostViewedContainer, []);
        });
    });
  };

  const initializeHeader = async () => {
    const header = document.querySelector("header");
    const mobileTools = header?.querySelector(":scope > .mobileTools");
    const menuButton = mobileTools?.querySelector("span");
    const mobileSearchButton = mobileTools?.querySelector("img");
    const navigation = header?.querySelector(":scope > nav");
    if (mobileTools && menuButton && navigation) {
      mobileTools.removeAttribute("aria-hidden");
      if (!navigation.id) navigation.id = "site-navigation";
      const actionLinks = [...(header.querySelectorAll(":scope > div:not(.mobileTools) button a"))];
      let mobileActions = navigation.querySelector(":scope > .mobile-nav-actions");
      if (!mobileActions) {
        mobileActions = document.createElement("div");
        mobileActions.className = "mobile-nav-actions";
        navigation.append(mobileActions);
      }
      menuButton.setAttribute("role", "button");
      menuButton.setAttribute("tabindex", "0");
      menuButton.setAttribute("aria-label", "Open navigation menu");
      menuButton.setAttribute("aria-controls", navigation.id);
      menuButton.setAttribute("aria-expanded", "false");

      const closeMenu = () => {
        header.classList.remove("mobile-nav-open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Open navigation menu");
      };
      const toggleMenu = () => {
        const isOpen = header.classList.toggle("mobile-nav-open");
        if (isOpen) {
          mobileActions.replaceChildren(...actionLinks.map((link) => {
            const item = document.createElement("a");
            item.href = link.href;
            item.textContent = link.textContent.trim();
            return item;
          }));
        }
        menuButton.setAttribute("aria-expanded", String(isOpen));
        menuButton.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
      };
      menuButton.addEventListener("click", toggleMenu);
      menuButton.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggleMenu();
        } else if (event.key === "Escape") closeMenu();
      });
      navigation.addEventListener("click", (event) => {
        if (event.target.closest("a")) closeMenu();
      });
      navigation.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          closeMenu();
          menuButton.focus();
        }
      });
      if (mobileSearchButton) {
        mobileSearchButton.setAttribute("role", "button");
        mobileSearchButton.setAttribute("tabindex", "0");
        mobileSearchButton.setAttribute("aria-label", "Search recipes");
        mobileSearchButton.style.cursor = "pointer";
        const openExplore = () => { window.location.href = "/pages/explore.html"; };
        mobileSearchButton.addEventListener("click", openExplore);
        mobileSearchButton.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openExplore();
          }
        });
      }
      document.addEventListener("click", (event) => {
        if (!header.contains(event.target)) closeMenu();
      });
      window.addEventListener("resize", () => {
        if (window.innerWidth > 700) closeMenu();
      });
    }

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

  const sendAuthRequest = async (endpoint, data, method = "POST") => {
    let response;
    try {
      response = await fetch(endpoint, {
        method,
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
    if (!response.ok) {
      if (endpoint === "/api/recipes" && method === "POST" && response.status === 404 && result.error === "API endpoint not found.") {
        throw new Error("Recipe creation is missing from the running backend. Stop it with Ctrl+C, restart with `node server.js`, then open http://127.0.0.1:3000/pages/addR.html.");
      }
      throw new Error(result.error || "The request could not be completed.");
    }
    return result;
  };

  const showDeleteConfirmation = (titleText, messageText) => new Promise((resolve) => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const overlay = document.createElement("div");
    overlay.className = "delete-confirmation-overlay";
    const dialog = document.createElement("section");
    dialog.className = "delete-confirmation-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "delete-confirmation-title");
    dialog.setAttribute("aria-describedby", "delete-confirmation-message");
    const heading = document.createElement("h2");
    heading.id = "delete-confirmation-title";
    heading.textContent = titleText;
    const message = document.createElement("p");
    message.id = "delete-confirmation-message";
    message.textContent = messageText;
    const actions = document.createElement("div");
    actions.className = "delete-confirmation-actions";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "delete-confirmation-cancel";
    cancelButton.textContent = "Cancel";
    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "delete-confirmation-confirm";
    confirmButton.textContent = "Delete";
    actions.append(cancelButton, confirmButton);
    dialog.append(heading, message, actions);
    overlay.append(dialog);

    let finished = false;
    const finish = (confirmed) => {
      if (finished) return;
      finished = true;
      document.removeEventListener("keydown", handleKeydown);
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
      resolve(confirmed);
    };
    const handleKeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      } else if (event.key === "Tab") {
        const focusable = [cancelButton, confirmButton];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    cancelButton.addEventListener("click", () => finish(false));
    confirmButton.addEventListener("click", () => finish(true));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) finish(false);
    });
    document.addEventListener("keydown", handleKeydown);
    document.body.style.overflow = "hidden";
    document.body.append(overlay);
    cancelButton.focus();
  });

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
        const nextPage = new URLSearchParams(window.location.search).get("next");
        const allowedNextPage = ["addR.html", "assistant.html"].includes(nextPage)
          || /^\/pages\/recipe\.html\?id=\d+$/.test(nextPage || "");
        window.location.href = allowedNextPage ? nextPage : "../index.html";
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
    const sortSelect = page.querySelector("#sort select, #sort [name='show']");
    const resultLabel = page.querySelector("#sort > p");
    const cardsContainer = page.querySelector("#allCards");
    const pagination = page.querySelector("#pages");
    const categorySlugs = {
      "all recipes": "",
      breakfast: "breakfast",
      lunch: "lunch",
      dinner: "dinner",
      vegetarian: "vegetarian",
      soups: "soups",
      desserts: "desserts",
      "quick & easy": "quick-easy",
    };
    const initialQuery = new URLSearchParams(window.location.search);
    let activeCategory = initialQuery.get("category") || "";
    searchInput.value = initialQuery.get("search") || "";
    let currentPage = 1;
    let requestSequence = 0;
    let searchTimer;
    const savedRecipeIds = new Set();
    const seedRecipeTitles = [
      "lemon ricotta pasta",
      "mediterranean chickpea salad",
      "lemon herb salmon",
      "the perfect avocado toast",
      "sunday morning pancakes",
      "roasted tomato soup",
      "brown butter cookies",
      "garden lunch bowl",
      "creamy spring rigatoni",
    ];

    const enableStaticRecipeCards = () => {
      const cards = [...cardsContainer.querySelectorAll(".cards")];
      cards.forEach((card) => {
        const heading = card.querySelector("h3");
        if (!heading) return;
        const title = heading.textContent.trim().toLowerCase();
        const recipeId = seedRecipeIds[title] || seedRecipeTitles.indexOf(title) + 1;
        if (recipeId < 1) return;
        const link = document.createElement("a");
        link.href = `recipe.html?id=${recipeId}`;
        link.textContent = heading.textContent.trim();
        heading.replaceChildren(link);
        card.dataset.recipeId = String(recipeId);
        card.setAttribute("role", "link");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `Open ${heading.textContent.trim()}`);
        card.style.cursor = "pointer";
        if (card.dataset.recipeNavigationBound) return;
        card.dataset.recipeNavigationBound = "true";
        card.addEventListener("click", (event) => {
          if (event.target.closest("a, button")) return;
          window.location.assign(link.href);
        });
        card.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            window.location.assign(link.href);
          }
        });
      });
    };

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

      card.setAttribute("role", "link");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `Open ${recipe.title}`);
      card.style.cursor = "pointer";
      card.addEventListener("click", (event) => {
        if (event.target.closest("a, button")) return;
        window.location.assign(titleLink.href);
      });
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          window.location.assign(titleLink.href);
        }
      });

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
        sort: sortSelect?.value || "popular",
      });
      if (searchInput.value.trim()) query.set("search", searchInput.value.trim());
      if (activeCategory) query.set("category", activeCategory);

      try {
        const result = await fetchRecipeJson(`/api/recipes?${query}`);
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

        const pageRecipeCount = recipes.length;
        resultLabel.textContent = `Showing ${pageRecipeCount} delicious recipe${pageRecipeCount === 1 ? "" : "s"}`;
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
        const staticCards = cardsContainer.querySelectorAll(".cards");
        if (staticCards.length) {
          enableStaticRecipeCards();
          resultLabel.textContent = `Showing ${staticCards.length} sample recipes. ${error.message}`;
        } else {
          resultLabel.textContent = "Recipes could not be loaded";
          showMessage(error.message);
        }
        pagination.replaceChildren();
      }
    };

    enableStaticRecipeCards();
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
    sortSelect?.addEventListener("change", () => {
      currentPage = 1;
      loadRecipes();
    });
    cardsContainer.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-save-recipe]");
      if (!button) {
        const card = event.target.closest(".cards");
        if (!card) return;
        const titleLink = card.querySelector("h3 a[href]");
        if (titleLink) window.location.assign(titleLink.href);
        return;
      }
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

  const initializeRecipePage = () => {
    const page = document.querySelector("#recipe");
    if (!page) return;

    const requestedId = new URLSearchParams(window.location.search).get("id");
    const initialTitle = page.querySelector("#desc h2")?.textContent.trim() || "";
    const loadRecipe = requestedId && /^\d+$/.test(requestedId)
      ? fetchRecipeJson(`/api/recipes/${encodeURIComponent(requestedId)}`).then((data) => data.recipe)
      : fetchRecipeJson(`/api/recipes?search=${encodeURIComponent(initialTitle)}&limit=1`)
        .then((data) => data.recipes?.[0] ? fetchRecipeJson(`/api/recipes/${data.recipes[0].id}`).then((detail) => detail.recipe) : null);

    loadRecipe.then(async (recipe) => {
        if (!recipe) return;
        const title = page.querySelector("#desc h2");
        const description = page.querySelector("#desc p:nth-child(3)");
        const category = page.querySelector("#desc > p:first-child");
        const categoryBreadcrumb = page.querySelector("#links a:nth-child(2)");
        const breadcrumb = page.querySelector("#links a:last-child");
        if (title) title.textContent = recipe.title;
        if (description) description.textContent = recipe.description || "A recipe shared by the Foodie community.";
        if (category) category.textContent = (recipe.category_name || "COMMUNITY RECIPE").toUpperCase();
        if (categoryBreadcrumb) {
          const categoryName = recipe.category_name || "All recipes";
          categoryBreadcrumb.href = recipe.category_slug
            ? `explore.html?category=${encodeURIComponent(recipe.category_slug)}`
            : "explore.html";
          categoryBreadcrumb.textContent = `${categoryName} / `;
        }
        if (breadcrumb) breadcrumb.textContent = recipe.title;

        const author = page.querySelector("#desc .flex > div:first-child h3");
        if (author) author.textContent = recipe.author_name || "Foodie cook";
        const authorMeta = page.querySelector("#desc .flex > div:first-child p");
        if (authorMeta) authorMeta.textContent = `${Number(recipe.view_count || 0)} ${Number(recipe.view_count || 0) === 1 ? "view" : "views"}`;
        let currentUser = null;
        try {
          currentUser = (await fetchRecipeJson("/api/auth/me")).user;
        } catch {
          currentUser = null;
        }

        const hero = page.querySelector(":scope > img");
        if (hero && recipe.cover_image) {
          hero.src = recipe.cover_image;
          hero.alt = recipe.title;
        }

        const info = [...page.querySelectorAll("#info > div h4")];
        const prep = Number(recipe.prep_time) || 0;
        const cook = Number(recipe.cooking_time) || 0;
        const total = prep + cook || cook;
        if (info[0]) info[0].textContent = total ? `${total} minutes` : "Not set";
        if (info[1]) info[1].textContent = `${prep || "—"} / ${cook || "—"} min`;
        if (info[2]) info[2].textContent = recipe.difficulty || "Not set";
        if (info[3]) info[3].textContent = recipe.servings ? `${recipe.servings} people` : "Not set";

        const ingredients = page.querySelector("#ingredients");
        if (ingredients) {
          const servingLabel = ingredients.querySelector(":scope > p");
          if (servingLabel) servingLabel.textContent = recipe.servings ? `For ${recipe.servings} servings` : "Ingredients";
          ingredients.querySelectorAll(":scope > .chk").forEach((item) => item.remove());
          const tip = ingredients.querySelector(":scope > #tip");
          const tipText = tip?.querySelector("p");
          const recipeTip = typeof recipe.tip === "string" ? recipe.tip.trim() : "";
          if (tip && tipText) {
            tipText.textContent = recipeTip;
            tip.hidden = !recipeTip;
          }
          (recipe.ingredients || []).forEach((ingredient, index) => {
            const row = document.createElement("div");
            row.className = "chk";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.id = `recipe-${recipe.id}-ingredient-${index}`;
            const label = document.createElement("label");
            label.htmlFor = checkbox.id;
            label.textContent = [ingredient.amount, ingredient.name].filter(Boolean).join(" ");
            row.append(checkbox, label);
            ingredients.insertBefore(row, tip);
          });
        }

        const instructionList = page.querySelector("#cookOrder ol");
        if (instructionList) {
          instructionList.replaceChildren();
          if (recipe.instructions?.length) {
            recipe.instructions.forEach((instruction) => {
              const item = document.createElement("li");
              const content = document.createElement("div");
              const stepTitle = document.createElement("h3");
              stepTitle.textContent = `Step ${instruction.step_number}`;
              const stepText = document.createElement("p");
              stepText.textContent = instruction.description;
              content.append(stepTitle, stepText);
              item.append(content);
              instructionList.append(item);
            });
          } else {
            const item = document.createElement("li");
            const text = document.createElement("p");
            text.textContent = "No cooking steps have been added yet.";
            item.append(text);
            instructionList.append(item);
          }
        }

        const recipeForm = page.querySelector("#recipe form");
        const commentInput = recipeForm?.querySelector("textarea");
        const commentButton = recipeForm?.querySelector("button");
        const commentList = document.createElement("div");
        commentList.className = "recipe-comments";
        commentList.setAttribute("aria-live", "polite");
        recipeForm?.querySelectorAll(":scope > div").forEach((item) => item.remove());
        if (recipeForm) recipeForm.append(commentList);

        let comments = [];
        const renderComments = () => {
          commentList.replaceChildren();
          if (!comments.length) {
            const empty = document.createElement("p");
            empty.className = "comment-empty";
            empty.textContent = "No comments yet. Be the first to share a tip.";
            commentList.append(empty);
          } else {
            comments.forEach((comment) => {
              const row = document.createElement("div");
              row.className = "recipe-comment";
              const avatar = document.createElement("img");
              avatar.src = comment.author_image || "/images/Portrait photo.png";
              avatar.alt = "";
              const body = document.createElement("div");
              const byline = document.createElement("h3");
              const date = new Date(`${String(comment.created_at).replace(" ", "T")}Z`);
              const formattedDate = Number.isNaN(date.getTime())
                ? comment.created_at
                : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
              byline.textContent = `${comment.author_name} · ${formattedDate}`;
              const text = document.createElement("p");
              text.textContent = comment.content;
              body.append(byline, text);
              let deleteButton = null;
              if (currentUser && (currentUser.role === "admin" || currentUser.id === comment.user_id)) {
                deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "recipe-delete-button comment-delete-button";
                deleteButton.textContent = "\u00d7";
                deleteButton.setAttribute("aria-label", "Delete comment");
                deleteButton.title = "Delete comment";
                deleteButton.addEventListener("click", async () => {
                  if (!await showDeleteConfirmation("Delete comment?", "This comment will be removed from the recipe.")) return;
                  deleteButton.disabled = true;
                  try {
                    await sendAuthRequest(`/api/comments/${comment.id}`, {}, "DELETE");
                    comments = comments.filter((item) => item.id !== comment.id);
                    renderComments();
                    commentFeedback("Comment deleted.");
                  } catch (error) {
                    commentFeedback(error.message);
                    deleteButton.disabled = false;
                  }
                });
              }
              row.append(avatar, body);
              if (deleteButton) row.append(deleteButton);
              commentList.append(row);
            });
          }
          if (authorMeta) {
            const views = Number(recipe.view_count || 0);
            authorMeta.textContent = `${views} ${views === 1 ? "view" : "views"}`;
          }
        };

        const commentFeedback = (message, needsLogin = false) => {
          let feedback = recipeForm.querySelector("[data-comment-feedback]");
          if (!feedback) {
            feedback = document.createElement("p");
            feedback.dataset.commentFeedback = "true";
            feedback.setAttribute("role", "status");
            recipeForm.insertBefore(feedback, commentInput);
          }
          feedback.replaceChildren(document.createTextNode(message));
          if (needsLogin) {
            const login = document.createElement("a");
            login.href = "logIn.html";
            login.textContent = "Log in";
            feedback.append(" ", login, " to post a comment.");
          }
        };

        try {
          const data = await fetchRecipeJson(`/api/recipes/${recipe.id}/comments`);
          comments = data.comments || [];
        } catch {
          comments = [];
        }
        renderComments();

        recipeForm?.addEventListener("submit", async (event) => {
          event.preventDefault();
          const content = commentInput.value.trim();
          if (!content) {
            commentFeedback("Write a comment before posting.");
            return;
          }
          commentButton.disabled = true;
          try {
            const result = await sendAuthRequest(`/api/recipes/${recipe.id}/comments`, { content });
            comments.push(result.comment);
            commentInput.value = "";
            commentFeedback("Your comment was posted.");
            renderComments();
          } catch (error) {
            const needsLogin = error.message === "Authentication required.";
            commentFeedback(needsLogin ? "Please " : error.message, needsLogin);
          } finally {
            commentButton.disabled = false;
          }
        });

        const saveButton = page.querySelector("#desc .flex > div:last-child button:first-child");
        const shareButton = page.querySelector("#desc .flex > div:last-child button:last-child");
        if (currentUser && (currentUser.role === "admin" || currentUser.id === recipe.user_id)) {
          const deleteRecipeButton = document.createElement("button");
          deleteRecipeButton.type = "button";
          deleteRecipeButton.className = "recipe-delete-button";
          deleteRecipeButton.textContent = "Delete recipe";
          shareButton?.parentElement.append(deleteRecipeButton);
          deleteRecipeButton.addEventListener("click", async () => {
            if (!await showDeleteConfirmation("Delete recipe?", `“${recipe.title}” will be permanently removed.`)) return;
            deleteRecipeButton.disabled = true;
            try {
              await sendAuthRequest(`/api/recipes/${recipe.id}`, {}, "DELETE");
              window.location.href = "explore.html";
            } catch (error) {
              commentFeedback(error.message);
              deleteRecipeButton.disabled = false;
            }
          });
        }
        let isSaved = false;
        const updateSaveButton = () => {
          if (!saveButton) return;
          saveButton.textContent = isSaved ? "♥ Saved recipe" : "♡ Save recipe";
          saveButton.setAttribute("aria-pressed", String(isSaved));
          saveButton.setAttribute("aria-label", isSaved ? "Remove saved recipe" : "Save recipe");
        };

        try {
          const saved = await fetchRecipeJson("/api/users/me/saved-recipes");
          isSaved = (saved.recipes || []).some((item) => item.id === recipe.id);
        } catch {
          isSaved = false;
        }
        updateSaveButton();

        saveButton?.addEventListener("click", async () => {
          saveButton.disabled = true;
          try {
            const response = await fetch(`/api/recipes/${recipe.id}/save`, {
              method: isSaved ? "DELETE" : "POST",
              credentials: "same-origin",
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not update saved recipes.");
            isSaved = !isSaved;
            updateSaveButton();
          } catch (error) {
            if (error.message === "Authentication required.") {
              window.location.href = `logIn.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
              return;
            }
            commentFeedback(error.message);
          } finally {
            saveButton.disabled = false;
          }
        });

        shareButton?.addEventListener("click", async () => {
          const shareData = { title: recipe.title, text: recipe.description || recipe.title, url: window.location.href };
          try {
            if (navigator.share) await navigator.share(shareData);
            else if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(window.location.href);
              commentFeedback("Recipe link copied to clipboard.");
            } else {
              window.prompt("Copy this recipe link:", window.location.href);
            }
          } catch (error) {
            if (error.name !== "AbortError") commentFeedback("Could not share this recipe.");
          }
        });
      })
      .catch((error) => {
        let notice = page.querySelector("[data-recipe-api-notice]");
        if (!notice) {
          notice = document.createElement("p");
          notice.dataset.recipeApiNotice = "true";
          notice.setAttribute("role", "alert");
          page.prepend(notice);
        }
        notice.textContent = error.message;
      });
  };

  const initializeRecipeSubmission = () => {
    const page = document.querySelector("#addR");
    if (!page) return;

    const basics = page.querySelector("#basics");
    const ingredientsForm = page.querySelector("#ingr");
    const instructionsForm = page.querySelector("#inst");
    const actions = page.querySelector("#btns");
    const category = basics.querySelector("#cat");
    const tipInput = ingredientsForm.querySelector("#recipeTipInput");
    const photoInput = basics.querySelector("#rImg");
    const ingredientContainer = ingredientsForm;
    const instructionContainer = instructionsForm.querySelector("#txtAreas")?.parentElement;
    const addIngredientButton = [...ingredientsForm.querySelectorAll("button")].at(-1);
    const addStepButton = [...instructionsForm.querySelectorAll("button")].at(-1);
    const actionButtons = [...actions.querySelectorAll("button")];
    const draftButton = actionButtons.find((button) => button.textContent.toLowerCase().includes("draft"));
    const publishButton = actionButtons.find((button) => button.textContent.toLowerCase().includes("publish"));
    if (!basics || !ingredientsForm || !instructionsForm || !actions || !category || !photoInput || !ingredientContainer || !draftButton || !publishButton) return;

    const titleInput = basics.querySelector("#rTitle");
    const descriptionInput = basics.querySelector("#rdesc");
    const timeInput = basics.querySelector("#time");
    const difficultyInput = basics.querySelector("#diff");
    const servingsInput = basics.querySelector("#serv");
    photoInput.accept = "image/jpeg,image/png,.jpg,.jpeg,.png";
    timeInput.min = "1";
    timeInput.max = "1440";
    servingsInput.min = "1";
    servingsInput.max = "1000";

    const placeholder = category.querySelector("option");
    category.replaceChildren(placeholder || new Option("Choose a category", ""));
    category.options[0].value = "";
    fetchRecipeJson("/api/categories")
      .then(({ categories = [] }) => {
        categories.forEach((item) => category.add(new Option(item.name, String(item.id))));
      })
      .catch(() => {
        ["breakfast", "lunch", "dinner", "vegetarian", "soups", "desserts", "quick-easy"].forEach((slug) => {
          const label = slug === "quick-easy" ? "Quick & easy" : slug[0].toUpperCase() + slug.slice(1);
          category.add(new Option(label, slug));
        });
      });

    const notice = (message, isError = false) => {
      let element = page.querySelector("[data-recipe-form-notice]");
      if (!element) {
        element = document.createElement("p");
        element.dataset.recipeFormNotice = "true";
        element.setAttribute("role", isError ? "alert" : "status");
        actions.before(element);
      }
      element.replaceChildren(document.createTextNode(message));
      element.style.color = isError ? "#a12828" : "#526b4f";
      element.setAttribute("role", isError ? "alert" : "status");
      if (isError && message === "Authentication required.") {
        const login = document.createElement("a");
        login.href = "logIn.html?next=addR.html";
        login.textContent = " Log in to save your recipe.";
        element.append(login);
      }
    };

    const addIngredientRow = () => {
      const row = document.createElement("div");
      row.id = "ingredient";
      const amount = document.createElement("input");
      amount.className = "recipe-ingredient-amount";
      amount.type = "text";
      amount.name = "amount";
      amount.placeholder = "Amount";
      amount.setAttribute("aria-label", "Ingredient amount");
      const name = document.createElement("input");
      name.className = "recipe-ingredient-name";
      name.type = "text";
      name.name = "ingrName";
      name.placeholder = "Ingredient name";
      name.setAttribute("aria-label", "Ingredient name");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-recipe-row";
      remove.setAttribute("aria-label", "Remove ingredient");
      remove.textContent = "×";
      remove.addEventListener("click", () => row.remove());
      row.append(amount, name, remove);
      ingredientContainer.insertBefore(row, addIngredientButton);
    };

    const existingIngredientRows = [...ingredientsForm.querySelectorAll("#ingredient")];
    existingIngredientRows.forEach((row, index) => {
      const amount = row.querySelector("input[name='amount']");
      if (amount) amount.type = "text";
      const name = row.querySelector("input[name='ingrName']");
      if (name) name.setAttribute("aria-label", "Ingredient name");
      const remove = row.querySelector("img");
      if (remove) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "remove-recipe-row";
        button.setAttribute("aria-label", "Remove ingredient");
        button.textContent = "×";
        button.addEventListener("click", () => row.remove());
        remove.replaceWith(button);
      }
      if (index === 0 && name) name.placeholder = "Ingredient name";
    });
    addIngredientButton.type = "button";
    addIngredientButton.addEventListener("click", addIngredientRow);

    const refreshStepLabels = () => {
      [...instructionsForm.querySelectorAll("#txtAreas")].forEach((row, index) => {
        const label = row.querySelector("label");
        const textarea = row.querySelector("textarea");
        if (label && textarea) {
          label.textContent = `Step ${index + 1}`;
          label.htmlFor = `recipeStep${index + 1}`;
          textarea.id = `recipeStep${index + 1}`;
          textarea.setAttribute("aria-label", `Step ${index + 1}`);
        }
        let remove = row.querySelector(".remove-recipe-row");
        if (!remove) {
          remove = document.createElement("button");
          remove.type = "button";
          remove.className = "remove-recipe-row";
          remove.textContent = "Remove step";
          remove.addEventListener("click", () => {
            row.remove();
            refreshStepLabels();
          });
          row.append(remove);
        }
      });
    };
    refreshStepLabels();
    addStepButton.type = "button";
    addStepButton.addEventListener("click", () => {
      const row = document.createElement("div");
      row.id = "txtAreas";
      const label = document.createElement("label");
      const textarea = document.createElement("textarea");
      textarea.placeholder = "Describe this step";
      row.append(label, textarea);
      instructionsForm.insertBefore(row, addStepButton);
      refreshStepLabels();
      textarea.focus();
    });

    let savedDraftId = null;
    let uploadedCoverPath = null;
    const submitRecipe = async (status) => {
      const title = titleInput.value.trim();
      const isPublishing = status === "published";
      if (!title) {
        notice("Enter a recipe title.", true);
        titleInput.focus();
        return;
      }

      const categoryId = category.value;
      const cookingTime = timeInput.value.trim();
      const difficulty = difficultyInput.value;
      const ingredientRows = [...ingredientsForm.querySelectorAll("#ingredient")];
      const ingredients = [];
      for (const row of ingredientRows) {
        const amount = row.querySelector("input[name='amount']")?.value.trim() || "";
        const name = row.querySelector("input[name='ingrName']")?.value.trim() || "";
        if (amount && !name) {
          notice("Enter a name for each ingredient that has an amount.", true);
          row.querySelector("input[name='ingrName']")?.focus();
          return;
        }
        if (name) ingredients.push({ amount, name, sort_order: ingredients.length });
      }
      const instructions = [...instructionsForm.querySelectorAll("#txtAreas textarea")]
        .map((input) => input.value.trim())
        .filter(Boolean);

      const file = photoInput.files?.[0];
      if (!file && !uploadedCoverPath) {
        notice("Choose a JPG or PNG cover photo before saving this recipe.", true);
        photoInput.focus();
        return;
      }

      if (isPublishing) {
        if (!categoryId) { notice("Choose a recipe category.", true); category.focus(); return; }
        if (!cookingTime || !Number.isInteger(Number(cookingTime)) || Number(cookingTime) < 1 || Number(cookingTime) > 1440) {
          notice("Enter a cooking time between 1 and 1440 minutes.", true);
          timeInput.focus();
          return;
        }
        if (!difficulty) { notice("Choose a difficulty.", true); difficultyInput.focus(); return; }
        if (!ingredients.length) { notice("Add at least one named ingredient.", true); return; }
        if (!instructions.length) { notice("Add at least one instruction step.", true); return; }
      }

      if (file && (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
        notice("Choose a JPG or PNG cover photo up to 10 MB.", true);
        photoInput.focus();
        return;
      }
      const buttons = [draftButton, publishButton];
      buttons.forEach((button) => { button.disabled = true; });
      try {
        const fileToken = file ? `${file.name}:${file.size}:${file.lastModified}` : "";
        if (file && fileToken !== photoInput.dataset.uploadedFile) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          let binary = "";
          for (let index = 0; index < bytes.length; index += 0x8000) {
            binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
          }
          const uploaded = await sendAuthRequest("/api/uploads/image", {
            purpose: "recipe",
            mime_type: file.type,
            data_base64: btoa(binary),
          });
          uploadedCoverPath = uploaded.image.path;
          photoInput.dataset.uploadedFile = fileToken;
        }
        const payload = {
          title,
          description: descriptionInput.value.trim(),
          tip: tipInput?.value.trim() || "",
          cover_image: uploadedCoverPath || undefined,
          category_id: categoryId || undefined,
          cooking_time: cookingTime ? Number(cookingTime) : undefined,
          difficulty: difficulty || undefined,
          servings: servingsInput.value ? Number(servingsInput.value) : undefined,
          status,
          ingredients,
          instructions,
        };
        const endpoint = savedDraftId ? `/api/recipes/${savedDraftId}` : "/api/recipes";
        const result = await sendAuthRequest(endpoint, payload, savedDraftId ? "PUT" : "POST");
        if (status === "draft") {
          savedDraftId = result.recipe.id;
          notice("Draft saved. You can continue editing and publish it when you are ready.");
        } else {
          notice("Recipe published successfully.");
          window.location.href = `recipe.html?id=${encodeURIComponent(result.recipe.id)}`;
        }
      } catch (error) {
        if (error.message === "Authentication required.") {
          window.location.href = "logIn.html?next=addR.html";
          return;
        }
        notice(error.message, true);
      } finally {
        buttons.forEach((button) => { button.disabled = false; });
      }
    };

    draftButton.type = "button";
    publishButton.type = "button";
    draftButton.addEventListener("click", () => submitRecipe("draft"));
    publishButton.addEventListener("click", () => submitRecipe("published"));
    [basics, ingredientsForm, instructionsForm].forEach((form) => form.addEventListener("submit", (event) => event.preventDefault()));
  };

  const initializeAssistant = () => {
    const page = document.querySelector("#assist");
    if (!page) return;
    const info = page.querySelector("#info");
    const ingredientInput = info.querySelector("#txtArea textarea");
    const preferenceSelect = info.querySelector("#dets div:first-child select");
    const timeSelect = info.querySelector("#dets div:last-child select");
    const generateButton = info.querySelector(":scope > button");
    const examples = [...page.querySelectorAll("#start button")];
    if (!ingredientInput || !preferenceSelect || !timeSelect || !generateButton) return;

    ingredientInput.id = "assistantIngredients";
    ingredientInput.name = "ingredients";
    ingredientInput.setAttribute("aria-label", "Ingredients in your kitchen, separated by commas");
    ingredientInput.previousElementSibling.htmlFor = ingredientInput.id;
    preferenceSelect.id = "assistantPreference";
    timeSelect.id = "assistantTimeLimit";
    preferenceSelect.setAttribute("aria-label", "Dietary preference");
    timeSelect.setAttribute("aria-label", "Available cooking time");
    preferenceSelect.options[0].value = "none";
    preferenceSelect.options[1].value = "vegan";
    preferenceSelect.options[2].value = "meat";
    timeSelect.options[0].value = "30";
    timeSelect.options[1].value = "60";
    timeSelect.options[2].value = "over60";

    let notice = page.querySelector("[data-ai-notice]");
    if (!notice) {
      notice = document.createElement("p");
      notice.dataset.aiNotice = "true";
      notice.setAttribute("role", "status");
      info.append(notice);
    }
    const setNotice = (message, isError = false) => {
      notice.hidden = !message;
      notice.replaceChildren(document.createTextNode(message));
      notice.style.color = isError ? "#a12828" : "#526b4f";
      notice.setAttribute("role", isError ? "alert" : "status");
      if (isError && message === "Authentication required.") {
        const login = document.createElement("a");
        login.href = "logIn.html?next=assistant.html";
        login.textContent = " Log in to use the AI assistant.";
        notice.append(login);
      }
    };

    let result = null;
    let requestController = null;
    let activeRequestId = null;
    const loadingPanel = document.createElement("section");
    loadingPanel.className = "ai-recipe-loading";
    loadingPanel.hidden = true;
    loadingPanel.setAttribute("role", "status");
    loadingPanel.setAttribute("aria-live", "polite");
    const loadingIcon = document.createElement("span");
    loadingIcon.className = "ai-loading-icon";
    loadingIcon.setAttribute("aria-hidden", "true");
    loadingIcon.textContent = "✧";
    const loadingTitle = document.createElement("h2");
    loadingTitle.textContent = "Something good is coming together.";
    const loadingDescription = document.createElement("p");
    loadingDescription.textContent = "Matching your ingredients and finding the right flavor balance. This may take a moment.";
    const progressTrack = document.createElement("div");
    progressTrack.className = "ai-loading-progress";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "Finding a recipe that matches your ingredients");
    const progressFill = document.createElement("span");
    progressTrack.append(progressFill);
    const loadingStatus = document.createElement("p");
    loadingStatus.className = "ai-loading-status";
    loadingStatus.textContent = "Creating your recipe…";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "ai-loading-cancel";
    cancelButton.textContent = "Cancel";
    loadingPanel.append(loadingIcon, loadingTitle, loadingDescription, progressTrack, loadingStatus, cancelButton);

    const resultPanel = document.createElement("section");
    resultPanel.className = "ai-recipe-result";
    resultPanel.hidden = true;
    resultPanel.setAttribute("aria-live", "polite");
    resultPanel.setAttribute("aria-label", "Generated recipe");
    info.after(loadingPanel);
    loadingPanel.after(resultPanel);

    const renderResult = (recipe) => {
      result = recipe;
      resultPanel.replaceChildren();
      const kicker = document.createElement("p");
      kicker.className = "ai-recipe-kicker";
      kicker.textContent = "✓  A LITTLE INSPIRATION, JUST FOR YOU";
      const heading = document.createElement("h2");
      heading.textContent = recipe.title;
      const image = document.createElement("img");
      image.className = "ai-recipe-image";
      image.src = "/images/PastaPhotoBig.png";
      image.alt = `A serving suggestion for ${recipe.title}`;
      const description = document.createElement("p");
      description.textContent = recipe.description;
      const metadata = document.createElement("p");
      metadata.className = "ai-recipe-meta";
      const difficulty = recipe.difficulty ? recipe.difficulty[0].toUpperCase() + recipe.difficulty.slice(1) : "Easy";
      metadata.textContent = `${recipe.cooking_time} minutes  ·  ${difficulty}  ·  Serves ${recipe.servings}`;
      const content = document.createElement("div");
      content.className = "ai-recipe-content";
      const ingredientsSection = document.createElement("section");
      const ingredientsHeading = document.createElement("h3");
      ingredientsHeading.textContent = "Ingredients";
      const ingredientList = document.createElement("ul");
      recipe.ingredients.forEach((ingredient) => {
        const item = document.createElement("li");
        item.textContent = [ingredient.amount, ingredient.name].filter(Boolean).join(" ");
        ingredientList.append(item);
      });
      ingredientsSection.append(ingredientsHeading, ingredientList);
      const instructionsSection = document.createElement("section");
      const stepsHeading = document.createElement("h3");
      stepsHeading.textContent = "Instructions";
      const steps = document.createElement("ol");
      recipe.instructions.forEach((step) => {
        const item = document.createElement("li");
        item.textContent = step;
        steps.append(item);
      });
      instructionsSection.append(stepsHeading, steps);
      content.append(ingredientsSection, instructionsSection);
      const actions = document.createElement("div");
      actions.className = "ai-recipe-actions";
      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.textContent = "Save Recipe";
      const tryAgainButton = document.createElement("button");
      tryAgainButton.type = "button";
      tryAgainButton.textContent = "Try another idea";
      actions.append(saveButton, tryAgainButton);
      resultPanel.append(kicker, heading, description, metadata, image, content, actions);
      resultPanel.hidden = false;
      resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });

      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        try {
          const saved = await sendAuthRequest("/api/recipes", {
            title: recipe.title,
            description: recipe.description,
            cover_image: "/images/PastaPhotoBig.png",
            category_id: recipe.category,
            cooking_time: recipe.cooking_time,
            difficulty: recipe.difficulty,
            servings: recipe.servings,
            status: "published",
            ingredients: recipe.ingredients,
            instructions: recipe.instructions,
          });
          saveButton.textContent = "Saved to My Kitchen";
          const viewRecipe = document.createElement("a");
          viewRecipe.href = `recipe.html?id=${encodeURIComponent(saved.recipe.id)}`;
          viewRecipe.textContent = "View recipe";
          actions.append(viewRecipe);
          setNotice("Generated recipe saved to your published recipes.");
        } catch (error) {
          if (error.message === "Authentication required.") {
            window.location.href = "logIn.html?next=assistant.html";
            return;
          }
          setNotice(error.message, true);
          saveButton.disabled = false;
        }
      });
      tryAgainButton.addEventListener("click", () => generateRecipe());
    };

    const generateRecipe = async () => {
      const ingredients = ingredientInput.value.split(",").map((item) => item.trim()).filter(Boolean);
      if (!ingredients.length) {
        setNotice("Enter ingredients separated by commas to get a recipe.", true);
        ingredientInput.focus();
        return;
      }
      if (ingredients.length > 50) {
        setNotice("Enter no more than 50 ingredients.", true);
        ingredientInput.focus();
        return;
      }
      const requestId = globalThis.crypto?.randomUUID?.() || `ai_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const selectedTimePreference = timeSelect.value;
      activeRequestId = requestId;
      requestController = new AbortController();
      resultPanel.hidden = true;
      loadingPanel.hidden = false;
      notice.hidden = true;
      info.setAttribute("aria-busy", "true");
      generateButton.disabled = true;
      generateButton.textContent = "Generating recipe…";
      cancelButton.disabled = false;
      cancelButton.onclick = () => {
        cancelButton.disabled = true;
        requestController?.abort();
        loadingStatus.textContent = "Cancelling recipe generation…";
        sendAuthRequest("/api/ai/cancel-generation", { request_id: requestId })
          .catch(() => {})
          .finally(() => { cancelButton.disabled = false; });
      };

      try {
        const response = await fetch("/api/ai/generate-recipe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          signal: requestController.signal,
          body: JSON.stringify({
            request_id: requestId,
            ingredients,
            dietary_preference: preferenceSelect.value === "none"
              ? "No preference"
              : preferenceSelect.value === "vegan" ? "Vegan" : "Preferably meat",
            time_limit: selectedTimePreference === "over60" ? 120 : Number(selectedTimePreference),
            time_preference: selectedTimePreference === "over60" ? "over-60" : "up-to-limit",
          }),
        });
        const responseText = await response.text();
        let data;
        try { data = JSON.parse(responseText); } catch {
          throw new Error("The AI API did not return JSON. Start the site with `node server.js` at http://127.0.0.1:3000.");
        }
        if (!response.ok) throw new Error(data.error || "The recipe could not be generated.");
        if (activeRequestId !== requestId) return;
        let generated = data.recipe;
        if (!generated) {
          try { generated = JSON.parse(data.generation.generated_recipe); } catch {
            throw new Error("The AI service returned an invalid recipe. Please try again.");
          }
        }
        renderResult(generated);
      } catch (error) {
        if (error.name === "AbortError") return;
        setNotice(error.message, true);
      } finally {
        if (activeRequestId === requestId) {
          activeRequestId = null;
          requestController = null;
          generateButton.disabled = false;
          generateButton.textContent = "Generate Recipe";
          info.removeAttribute("aria-busy");
          loadingPanel.hidden = true;
          cancelButton.disabled = false;
        }
      }
    };

    examples.forEach((button) => {
      button.type = "button";
      button.addEventListener("click", () => {
        ingredientInput.value = button.textContent.trim();
        ingredientInput.focus();
      });
    });
    generateButton.type = "button";
    generateButton.addEventListener("click", generateRecipe);
  };

  const initializeProfile = async () => {
    const page = document.querySelector("#profile");
    if (!page) return;

    const showNotice = (message, isError = false) => {
      let notice = page.querySelector("[data-profile-notice]");
      if (!notice) {
        notice = document.createElement("p");
        notice.dataset.profileNotice = "true";
        notice.setAttribute("role", "status");
        page.prepend(notice);
      }
      notice.textContent = message;
      notice.style.color = isError ? "#a12828" : "#526b4f";
    };

    let auth;
    try {
      auth = await fetchRecipeJson("/api/auth/me");
    } catch {
      window.location.href = "logIn.html";
      return;
    }

    const user = auth.user;
    showNotice("Loading your kitchen…");
    const hero = page.querySelector("#pp");
    const avatar = hero?.querySelector(":scope > img");
    const profileName = hero?.querySelector(":scope > div h2");
    const usernameAndLocation = hero?.querySelector(":scope > div h4");
    const bio = hero?.querySelector(":scope > div > p");
    const stats = hero?.querySelector(":scope > div > div");
    const editButton = hero?.querySelector(":scope > button");
    const tabLinks = [...page.querySelectorAll("#saved a")];
    const mySection = page.querySelector(":scope > #fresh");
    const savedSection = page.querySelectorAll(":scope > #fresh")[1];
    const myContainer = mySection?.querySelector(":scope > div");
    const savedContainer = savedSection?.querySelector(":scope > div:nth-child(2)");
    const sectionTitle = page.querySelector("#myKtchn h2");
    if (!hero || !avatar || !profileName || !usernameAndLocation || !bio || !stats || !editButton || !mySection || !savedSection || !myContainer || !savedContainer) return;

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "profile-logout-button";
    logoutButton.textContent = "Log Out";
    hero.append(logoutButton);
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        await sendAuthRequest("/api/auth/logout", {});
        window.location.href = "../index.html";
      } catch (error) {
        showNotice(error.message, true);
        logoutButton.disabled = false;
      }
    });

    mySection.id = "profileMyRecipes";
    savedSection.id = "profileSavedRecipes";
    myContainer.classList.add("recipe-grid");
    savedContainer.classList.add("recipe-grid");
    myContainer.replaceChildren();
    savedContainer.replaceChildren();
    mySection.hidden = true;
    savedSection.hidden = true;

    let profile = null;
    let myRecipes = [];
    let savedRecipes = [];
    const setProfileDetails = (data) => {
      profile = data;
      profileName.textContent = profile.full_name || "Foodie cook";
      usernameAndLocation.textContent = `@${profile.username || user.username}${profile.location ? ` · ${profile.location}` : ""}`;
      bio.textContent = profile.bio || "A Foodie community cook, sharing recipes from their kitchen.";
      if (profile.profile_image) avatar.src = profile.profile_image;
      avatar.alt = `${profile.full_name || "User"}'s profile photo`;
      const values = [
        `${profile.recipe_count ?? myRecipes.length} recipes`,
        "0 followers",
        "0 following",
      ];
      [...stats.querySelectorAll("p")].forEach((item, index) => {
        if (values[index]) item.textContent = values[index];
      });
    };

    const makeCard = (recipe) => {
      const card = document.createElement("article");
      card.className = "cards";
      const image = document.createElement("img");
      image.src = recipe.cover_image || "/images/Recipe photo.png";
      image.alt = recipe.title;
      image.addEventListener("error", () => { image.src = "/images/Recipe photo.png"; }, { once: true });
      card.append(image);

      const topRow = document.createElement("div");
      const category = document.createElement("p");
      category.textContent = (recipe.category_name || "RECIPE").toUpperCase();
      topRow.append(category);
      const savedTag = document.createElement("span");
      savedTag.textContent = recipe.saved_at ? "SAVED" : "";
      topRow.append(savedTag);
      card.append(topRow);

      const title = document.createElement("h3");
      const titleLink = document.createElement("a");
      titleLink.href = `recipe.html?id=${encodeURIComponent(recipe.id)}`;
      titleLink.textContent = recipe.title;
      title.append(titleLink);
      card.append(title);

      const author = document.createElement("p");
      author.textContent = `By ${recipe.author_name || profile?.full_name || user.full_name}`;
      card.append(author);

      const metadata = document.createElement("div");
      const time = document.createElement("div");
      const clock = document.createElement("img");
      clock.src = "/images/clock.png";
      clock.alt = "";
      const timeText = document.createElement("p");
      const minutes = (Number(recipe.prep_time) || 0) + (Number(recipe.cooking_time) || 0);
      timeText.textContent = minutes ? `${minutes} min · ${recipe.difficulty || "Easy"}` : (recipe.difficulty || "Time not set");
      time.append(clock, timeText);
      const rating = document.createElement("div");
      const star = document.createElement("img");
      star.src = "/images/star.png";
      star.alt = "Rating";
      star.className = "brokens";
      const ratingText = document.createElement("p");
      ratingText.textContent = Number(recipe.rating || 0).toFixed(1);
      rating.append(star, ratingText);
      metadata.append(time, rating);
      card.append(metadata);
      card.setAttribute("role", "link");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `Open ${recipe.title}`);
      card.addEventListener("click", (event) => {
        if (event.target.closest("a, button")) return;
        window.location.href = titleLink.href;
      });
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          window.location.href = titleLink.href;
        }
      });
      return card;
    };

    const renderList = (container, recipes, emptyText) => {
      container.replaceChildren();
      if (!recipes.length) {
        const empty = document.createElement("p");
        empty.className = "profile-empty";
        empty.textContent = emptyText;
        container.append(empty);
        return;
      }
      recipes.forEach((recipe) => container.append(makeCard(recipe)));
    };

    const setTab = (tab) => {
      const showSaved = tab === "saved";
      mySection.hidden = showSaved;
      savedSection.hidden = !showSaved;
      if (sectionTitle) sectionTitle.textContent = showSaved ? "Saved Recipes" : "My Recipes";
      tabLinks.forEach((link, index) => {
        const active = (index === 1) === showSaved;
        link.classList.toggle("is-active", active);
        link.setAttribute("aria-current", active ? "page" : "false");
      });
    };

    const savedLink = tabLinks[1];
    const myLink = tabLinks[0];
    if (myLink) myLink.textContent = "My Recipes";
    if (savedLink) savedLink.textContent = "Saved Recipes";
    tabLinks.forEach((link, index) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        setTab(index === 1 ? "saved" : "my");
      });
    });

    const form = document.createElement("form");
    form.className = "profile-edit-form";
    form.hidden = true;
    const formTitle = document.createElement("h2");
    formTitle.textContent = "Edit profile";
    form.append(formTitle);

    const addField = (labelText, name, type = "text") => {
      const wrap = document.createElement("div");
      const label = document.createElement("label");
      label.htmlFor = `profile-edit-${name}`;
      label.textContent = labelText;
      const input = type === "textarea" ? document.createElement("textarea") : document.createElement("input");
      input.id = label.htmlFor;
      input.name = name;
      if (type !== "textarea") input.type = type;
      wrap.append(label, input);
      form.append(wrap);
      return input;
    };

    const fullNameInput = addField("Full name", "full_name");
    const usernameInput = addField("Username", "username");
    const locationInput = addField("Location", "location");
    const bioInput = addField("Short bio", "bio", "textarea");
    const imageInput = addField("Profile photo", "profile_photo", "file");
    imageInput.accept = "image/jpeg,image/png,image/webp";

    const formActions = document.createElement("div");
    formActions.className = "profile-edit-actions";
    const saveProfileButton = document.createElement("button");
    saveProfileButton.type = "submit";
    saveProfileButton.textContent = "Save changes";
    const cancelProfileButton = document.createElement("button");
    cancelProfileButton.type = "button";
    cancelProfileButton.textContent = "Cancel";
    formActions.append(saveProfileButton, cancelProfileButton);
    form.append(formActions);
    page.insertBefore(form, page.querySelector("#saved"));

    const fillEditForm = () => {
      fullNameInput.value = profile.full_name || "";
      usernameInput.value = profile.username || "";
      locationInput.value = profile.location || "";
      bioInput.value = profile.bio || "";
      imageInput.value = "";
    };
    editButton.addEventListener("click", () => {
      fillEditForm();
      form.hidden = !form.hidden;
      if (!form.hidden) form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    cancelProfileButton.addEventListener("click", () => { form.hidden = true; });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      saveProfileButton.disabled = true;
      try {
        let profileImage = profile.profile_image || null;
        const imageFile = imageInput.files?.[0];
        if (imageFile) {
          if (!imageFile.type || imageFile.size > 10 * 1024 * 1024) throw new Error("Choose a JPEG, PNG, or WebP image up to 10 MB.");
          const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
          if (!acceptedTypes.includes(imageFile.type)) throw new Error("Choose a JPEG, PNG, or WebP image.");
          const bytes = new Uint8Array(await imageFile.arrayBuffer());
          let binary = "";
          for (let index = 0; index < bytes.length; index += 0x8000) {
            binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
          }
          const upload = await sendAuthRequest("/api/uploads/image", {
            mime_type: imageFile.type,
            data_base64: btoa(binary),
          });
          profileImage = upload.image.path;
        }

        const result = await sendAuthRequest("/api/users/me", {
          full_name: fullNameInput.value.trim(),
          username: usernameInput.value.trim(),
          location: locationInput.value.trim(),
          bio: bioInput.value.trim(),
          profile_image: profileImage,
        }, "PUT");
        setProfileDetails(result.user);
        renderList(myContainer, myRecipes, "You haven’t published any recipes yet.");
        form.hidden = true;
        showNotice("Profile updated.");
      } catch (error) {
        showNotice(error.message, true);
      } finally {
        saveProfileButton.disabled = false;
      }
    });

    try {
      const [profileResult, recipesResult, savedResult] = await Promise.all([
        fetchRecipeJson(`/api/users/${user.id}`),
        fetchRecipeJson("/api/users/me/recipes"),
        fetchRecipeJson("/api/users/me/saved-recipes"),
      ]);
      setProfileDetails(profileResult.user);
      myRecipes = recipesResult.recipes || [];
      savedRecipes = savedResult.recipes || [];
      renderList(myContainer, myRecipes, "You haven’t published any recipes yet.");
      renderList(savedContainer, savedRecipes, "You haven’t saved any recipes yet.");
      page.querySelector("[data-profile-notice]")?.remove();
      if (myLink) myLink.textContent = `My Recipes (${myRecipes.length})`;
      if (savedLink) savedLink.textContent = `Saved Recipes (${savedRecipes.length})`;
      const initialTab = new URLSearchParams(window.location.search).get("tab");
      setTab(initialTab === "saved" ? "saved" : "my");
    } catch (error) {
      showNotice(error.message, true);
    }
  };

  initializeHeader();
  initializeLogin();
  initializeRegistration();
  initializeExplore();
  initializeHome();
  initializeRecipePage();
  initializeRecipeSubmission();
  initializeAssistant();
  initializeProfile();
})();
