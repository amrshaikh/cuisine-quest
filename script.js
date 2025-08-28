// DOM Elements
const quizContainer = document.getElementById('quiz-container');
const mainContent = document.getElementById('main-content');
const resultsContainer = document.getElementById('results-container');
const messageContainer = document.getElementById('message-container');
const modalOverlay = document.getElementById('recipe-modal');
const modalContent = document.getElementById('modal-content');
const modalCloseBtn = document.getElementById('modal-close-btn');
const startOverBtn = document.getElementById('start-over-btn');

// API URL
const API_BASE_URL = 'https://www.themealdb.com/api/json/v1/1/';

// Quiz Data
const quizData = {
    cuisines: ["American", "British", "Chinese", "Indian", "Italian", "Japanese", "Mexican", "Thai"],
    categories: ["Beef", "Chicken", "Dessert", "Lamb", "Pasta", "Seafood", "Vegan", "Breakfast"]
};

let quizAnswers = {};

// --- Event Listeners ---
startOverBtn.addEventListener('click', startQuiz);
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });
modalCloseBtn.addEventListener('click', closeModal);

// --- Functions ---

function startQuiz() {
    quizAnswers = { cuisine: null, category: null, ingredient: null };
    mainContent.classList.add('hidden');
    quizContainer.classList.remove('hidden');
    renderQuizStep(1);
}

function renderQuizStep(step) {
    if (step === 1) { // Question 1: Cuisine
        const optionsHTML = quizData.cuisines.map(option => 
            `<button class="option-btn" onclick="handleAnswer('cuisine', '${option}')">${option}</button>`
        ).join('');
        quizContainer.innerHTML = `
            <div class="quiz-step">
                <h2>Step 1: Choose a Cuisine</h2>
                <div class="options-container">${optionsHTML}</div>
            </div>`;
    } else if (step === 2) { // Question 2: Category
        const optionsHTML = quizData.categories.map(option => 
            `<button class="option-btn" onclick="handleAnswer('category', '${option}')">${option}</button>`
        ).join('');
        quizContainer.innerHTML = `
            <div class="quiz-step">
                <h2>Step 2: Choose a Meal Type</h2>
                <div class="options-container">${optionsHTML}</div>
            </div>`;
    } else if (step === 3) { // Question 3: Main Ingredient
        quizContainer.innerHTML = `
            <div class="quiz-step">
                <h2>Step 3: What's your main ingredient? (Optional)</h2>
                <div class="ingredient-input-container">
                    <input type="text" id="ingredient-input" placeholder="e.g., Chicken, Salmon, Tofu">
                    <button id="find-recipes-btn">Find Recipes</button>
                </div>
            </div>`;
        document.getElementById('find-recipes-btn').addEventListener('click', () => {
            const ingredient = document.getElementById('ingredient-input').value.trim();
            handleAnswer('ingredient', ingredient);
        });
    }
}

function handleAnswer(type, value) {
    quizAnswers[type] = value;
    if (type === 'cuisine') {
        renderQuizStep(2);
    } else if (type === 'category') {
        renderQuizStep(3);
    } else if (type === 'ingredient') {
        getRecommendations();
    }
}

/**
 * Helper function to find the intersection of multiple recipe arrays
 */
function intersect(arrays) {
    if (!arrays || arrays.length === 0) return [];
    // Filter out any empty/null arrays from the API calls
    const validArrays = arrays.filter(arr => arr && arr.length > 0);
    if (validArrays.length === 0) return [];
    
    const mealIdSets = validArrays.map(arr => new Set(arr.map(meal => meal.idMeal)));
    let intersection = new Set(mealIdSets[0]);

    for (let i = 1; i < mealIdSets.length; i++) {
        intersection = new Set([...intersection].filter(id => mealIdSets[i].has(id)));
    }
    
    // Return the full meal objects from the first array that match the intersected IDs
    return validArrays[0].filter(meal => intersection.has(meal.idMeal));
}


async function getRecommendations() {
    quizContainer.classList.add('hidden');
    mainContent.classList.remove('hidden');
    displayMessage('Finding the perfect recipes for you...');
    resultsContainer.innerHTML = '';

    try {
        // Fetch all potential recipe lists based on answers
        const cuisinePromise = fetch(`${API_BASE_URL}filter.php?a=${quizAnswers.cuisine}`).then(res => res.json());
        const categoryPromise = fetch(`${API_BASE_URL}filter.php?c=${quizAnswers.category}`).then(res => res.json());
        const ingredientPromise = quizAnswers.ingredient 
            ? fetch(`${API_BASE_URL}search.php?s=${quizAnswers.ingredient}`).then(res => res.json())
            : Promise.resolve({ meals: null });

        const [cuisineResult, categoryResult, ingredientResult] = await Promise.all([cuisinePromise, categoryPromise, ingredientPromise]);

        const cuisineMeals = cuisineResult.meals;
        const categoryMeals = categoryResult.meals;
        const ingredientMeals = ingredientResult.meals;

        let finalMeals = [];
        let message = '';

        // Tier 1: Try for a perfect match (Cuisine + Category + Ingredient)
        if (quizAnswers.ingredient) {
            finalMeals = intersect([cuisineMeals, categoryMeals, ingredientMeals]);
        }
        
        // Tier 2: Fallback to Cuisine + Category
        if (finalMeals.length === 0) {
            finalMeals = intersect([cuisineMeals, categoryMeals]);
            if (finalMeals.length > 0) {
                message = `We couldn't find a perfect match, but here are some ${quizAnswers.cuisine} ${quizAnswers.category} dishes.`;
            }
        }
        
        // Tier 3: Fallback to Cuisine + Ingredient
        if (finalMeals.length === 0 && quizAnswers.ingredient) {
            finalMeals = intersect([cuisineMeals, ingredientMeals]);
             if (finalMeals.length > 0) {
                message = `We couldn't find that combination, but here are some ${quizAnswers.cuisine} dishes with ${quizAnswers.ingredient}.`;
            }
        }

        // Tier 4: Fallback to Category + Ingredient
        if (finalMeals.length === 0 && quizAnswers.ingredient) {
            finalMeals = intersect([categoryMeals, ingredientMeals]);
            if (finalMeals.length > 0) {
                message = `We couldn't find that combination, but here are some ${quizAnswers.category} dishes with ${quizAnswers.ingredient}.`;
            }
        }

        // Tier 5 & 6: Fallback to single criteria if still no results
        if (finalMeals.length === 0) {
            if (cuisineMeals && cuisineMeals.length > 0) {
                finalMeals = cuisineMeals;
                message = `We couldn't find a match. Here are some popular ${quizAnswers.cuisine} recipes.`;
            } else if (categoryMeals && categoryMeals.length > 0) {
                finalMeals = categoryMeals;
                message = `We couldn't find a match. Here are some popular ${quizAnswers.category} recipes.`;
            }
        }

        if (finalMeals.length > 0) {
            displayRecipes(finalMeals);
            displayMessage(message);
        } else {
            resultsContainer.innerHTML = '';
            displayMessage('Sorry, no recipes match your criteria. Please try a different combination!');
        }

    } catch (error) {
        console.error('Error fetching data:', error);
        displayMessage('An error occurred. Please try again later.');
    }
}

function displayRecipes(recipes) {
    resultsContainer.innerHTML = '';
    recipes.forEach(recipe => {
        const recipeCard = document.createElement('div');
        recipeCard.className = 'recipe-card';
        recipeCard.innerHTML = `
            <img src="${recipe.strMealThumb}" alt="${recipe.strMeal}" onerror="this.onerror=null;this.src='https://placehold.co/600x400/f0f0f0/ccc?text=Image+Not+Found';">
            <div class="recipe-card-content">
                <h3>${recipe.strMeal}</h3>
            </div>
        `;
        recipeCard.addEventListener('click', () => showRecipeDetails(recipe.idMeal));
        resultsContainer.appendChild(recipeCard);
    });
}

async function showRecipeDetails(mealId) {
    try {
        const response = await fetch(`${API_BASE_URL}lookup.php?i=${mealId}`);
        const data = await response.json();
        if (data.meals && data.meals[0]) {
            displayRecipeModal(data.meals[0]);
        }
    } catch (error) {
        console.error('Error fetching recipe details:', error);
    }
}

function displayRecipeModal(recipe) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
        if (recipe[`strIngredient${i}`]) {
            ingredients.push(`${recipe[`strIngredient${i}`]} - ${recipe[`strMeasure${i}`]}`);
        } else {
            break;
        }
    }

    modalContent.innerHTML = `
        <h2>${recipe.strMeal}</h2>
        <h3>Ingredients</h3>
        <ul>${ingredients.map(ing => `<li>${ing}</li>`).join('')}</ul>
        <h3>Instructions</h3>
        <p>${recipe.strInstructions}</p>
        ${recipe.strYoutube ? `<a href="${recipe.strYoutube}" target="_blank">Watch Video</a>` : ''}
    `;
    modalOverlay.classList.add('show');
}

function closeModal() { 
    modalOverlay.classList.remove('show'); 
}
function displayMessage(message) { 
    messageContainer.textContent = message; 
}

startQuiz();
