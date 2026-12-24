
document.addEventListener("DOMContentLoaded", function () {

    // Get HTML elements
    const addMemoryBtn = document.getElementById("addMemoryBtn");
    const introAddBtn = document.getElementById("introAddBtn");
    const formSection = document.getElementById("formSection");
    const memoryForm = document.getElementById("memoryForm");
    const formTitle = document.getElementById("formTitle");
    const closeFormBtn = document.getElementById("closeFormBtn");
    const cancelBtn = document.getElementById("cancelBtn");

    const titleInput = document.getElementById("title");
    const dateInput = document.getElementById("date");
    const categoryInput = document.getElementById("category");
    const descriptionInput = document.getElementById("description");
    const tagsInput = document.getElementById("tagsInput");
    const imageInput = document.getElementById("imageInput");

    const previewContainer = document.getElementById("previewContainer");
    const imagePreview = document.getElementById("imagePreview");
    const formMessage = document.getElementById("formMessage");

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");
    const favouriteFilter = document.getElementById("favouriteFilter");
    const clearFiltersBtn = document.getElementById("clearFiltersBtn");

    const memoryContainer = document.getElementById("memoryContainer");
    const memoryCount = document.getElementById("memoryCount");
    const emptyState = document.getElementById("emptyState");

    const prevMonthBtn = document.getElementById("prevMonthBtn");
    const nextMonthBtn = document.getElementById("nextMonthBtn");
    const calendarMonth = document.getElementById("calendarMonth");
    const calendarGrid = document.getElementById("calendarGrid");
    const clearDateBtn = document.getElementById("clearDateBtn");
    const dateFilterMessage = document.getElementById("dateFilterMessage");

    const memoryModal = document.getElementById("memoryModal");
    const modalBody = document.getElementById("modalBody");
    const modalCloseBtn = document.getElementById("modalCloseBtn");

    // App data
    let memories = [];

    try {
        memories = JSON.parse(localStorage.getItem("memoryLaneData")) || [];
    } catch (error) {
        memories = [];
    }

    memories = memories.map(memory => ({
        ...memory,
        images: Array.isArray(memory.images)
            ? memory.images
            : (memory.image ? [memory.image] : []),
        tags: Array.isArray(memory.tags) ? memory.tags : [],
        favourite: memory.favourite === true
    }));

    let selectedImages = [];
    let editingMemoryId = null;
    let selectedDate = null;

    const today = new Date();
    let calendarYear = today.getFullYear();
    let calendarMonthIndex = today.getMonth();

    function saveMemories() {
        try {
            localStorage.setItem("memoryLaneData", JSON.stringify(memories));
            return true;
        } catch (error) {
            alert("Storage is full. Please remove some photos and try again.");
            return false;
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };
            return entities[character];
        });
    }

    function getMemoryImages(memory) {
        return Array.isArray(memory.images)
            ? memory.images
            : (memory.image ? [memory.image] : []);
    }

    // Open the new memory form
    function openNewMemoryForm() {
        memoryForm.reset();
        selectedImages = [];
        editingMemoryId = null;

        imagePreview.innerHTML = "";
        previewContainer.hidden = true;
        imageInput.value = "";
        formMessage.textContent = "";

        formTitle.textContent = "Save a memory";
        memoryForm.querySelector(".save-btn").textContent =
            "Save this memory ↗";

        formSection.hidden = false;

        formSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    addMemoryBtn.addEventListener("click", openNewMemoryForm);
    introAddBtn.addEventListener("click", openNewMemoryForm);

    function closeForm() {
        formSection.hidden = true;
        memoryForm.reset();
        selectedImages = [];
        editingMemoryId = null;
        imagePreview.innerHTML = "";
        previewContainer.hidden = true;
        formMessage.textContent = "";
    }

    closeFormBtn.addEventListener("click", closeForm);
    cancelBtn.addEventListener("click", closeForm);

    // Image selection
    imageInput.addEventListener("change", function () {
        const files = Array.from(imageInput.files);

        for (const file of files) {
            if (!file.type.startsWith("image/")) {
                formMessage.textContent = "Please choose image files only.";
                continue;
            }

            if (file.size > 5 * 1024 * 1024) {
                formMessage.textContent =
                    file.name + " is larger than 5 MB.";
                continue;
            }

            if (selectedImages.length >= 5) {
                formMessage.textContent = "You can add up to 5 photos.";
                break;
            }

            selectedImages.push({
                id: crypto.randomUUID
                    ? crypto.randomUUID()
                    : String(Date.now() + Math.random()),
                file: file,
                data: null
            });
        }

        imageInput.value = "";
        renderImagePreviews();
    });

    function renderImagePreviews() {
        imagePreview.innerHTML = "";

        if (selectedImages.length === 0) {
            previewContainer.hidden = true;
            return;
        }

        previewContainer.hidden = false;

        selectedImages.forEach(function (item) {
            const wrapper = document.createElement("div");
            wrapper.className = "preview-item";

            const img = document.createElement("img");
            img.alt = "Selected memory photo";

            const imageSource = item.data || URL.createObjectURL(item.file);
            img.src = imageSource;

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "remove-photo";
            removeButton.textContent = "×";
            removeButton.setAttribute("aria-label", "Remove photo");

            removeButton.addEventListener("click", function () {
                selectedImages = selectedImages.filter(
                    image => image.id !== item.id
                );
                renderImagePreviews();
            });

            wrapper.appendChild(img);
            wrapper.appendChild(removeButton);
            imagePreview.appendChild(wrapper);
        });
    }

    // Compress images before saving
    function compressImage(file) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();

            reader.onload = function () {
                const img = new Image();

                img.onload = function () {
                    const maxSize = 1000;
                    let width = img.width;
                    let height = img.height;

                    if (width > maxSize || height > maxSize) {
                        const ratio = Math.min(
                            maxSize / width,
                            maxSize / height
                        );

                        width = Math.round(width * ratio);
                        height = Math.round(height * ratio);
                    }

                    const canvas = document.createElement("canvas");
                    canvas.width = width;
                    canvas.height = height;

                    const context = canvas.getContext("2d");
                    context.drawImage(img, 0, 0, width, height);

                    resolve(canvas.toDataURL("image/jpeg", 0.75));
                };

                img.onerror = reject;
                img.src = reader.result;
            };

            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // Save or update a memory
    memoryForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        formMessage.textContent = "";

        const title = titleInput.value.trim();
        const date = dateInput.value;
        const category = categoryInput.value;
        const description = descriptionInput.value.trim();

        if (!title || !date || !category || !description) {
            formMessage.textContent = "Please fill in all required fields.";
            return;
        }

        const saveButton = memoryForm.querySelector(".save-btn");
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        try {
            const imageData = [];

            for (const item of selectedImages) {
                if (item.data) {
                    imageData.push(item.data);
                } else if (item.file) {
                    imageData.push(await compressImage(item.file));
                }
            }

            const tags = tagsInput.value
                .split(",")
                .map(tag => tag.trim())
                .filter(tag => tag.length > 0);

            if (editingMemoryId !== null) {
                const index = memories.findIndex(
                    memory => memory.id === editingMemoryId
                );

                if (index !== -1) {
                    memories[index] = {
                        ...memories[index],
                        title,
                        date,
                        category,
                        description,
                        tags,
                        images: imageData
                    };
                }
            } else {
                memories.unshift({
                    id: crypto.randomUUID
                        ? crypto.randomUUID()
                        : String(Date.now()),
                    title,
                    date,
                    category,
                    description,
                    tags,
                    images: imageData,
                    favourite: false
                });
            }

            if (saveMemories()) {
                closeForm();
                displayMemories();
                renderCalendar();
            }
        } catch (error) {
            console.error(error);
            formMessage.textContent =
                "Could not save the photos. Please try smaller images.";
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = editingMemoryId === null
                ? "Save this memory ↗"
                : "Update memory ↗";
        }
    });

    // Filtering memories
    function getFilteredMemories() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        const category = categoryFilter.value;
        const favourite = favouriteFilter.value;

        return memories.filter(function (memory) {
            const searchableText = [
                memory.title,
                memory.description,
                memory.category,
                ...(memory.tags || [])
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchTerm);
            const matchesCategory =
                category === "All" || memory.category === category;
            const matchesFavourite =
                favourite === "All" ||
                (favourite === "Favourites" && memory.favourite);
            const matchesDate =
                !selectedDate || memory.date === selectedDate;

            return matchesSearch &&
                matchesCategory &&
                matchesFavourite &&
                matchesDate;
        });
    }

    function displayMemories() {
        const filteredMemories = getFilteredMemories();

        memoryContainer.innerHTML = "";
        memoryCount.textContent =
            filteredMemories.length + " memories saved";

        emptyState.hidden = filteredMemories.length !== 0;

        filteredMemories.forEach(function (memory) {
            const card = document.createElement("article");
            card.className = "memory-card";

            const images = getMemoryImages(memory);
            const imageHTML = images.length
                ? `<img src="${images[0]}" alt="Memory photograph">`
                : `<div class="card-placeholder">✧</div>`;

            const tagsHTML = (memory.tags || [])
                .map(tag => `<span class="tag">#${escapeHTML(tag)}</span>`)
                .join("");

            card.innerHTML = `
                <div class="card-image">${imageHTML}</div>
                <div class="card-content">
                    <p class="card-meta">
                        ${escapeHTML(memory.category)} · ${escapeHTML(memory.date)}
                    </p>
                    <h3>${escapeHTML(memory.title)}</h3>
                    <p class="card-description">
                        ${escapeHTML(memory.description)}
                    </p>
                    <div class="card-tags">${tagsHTML}</div>
                    <div class="card-actions">
                        <button class="favourite-btn" type="button">
                            ${memory.favourite ? "♥" : "♡"}
                        </button>
                        <button class="view-btn" type="button">View memory ↗</button>
                        <button class="delete-btn" type="button">Delete</button>
                    </div>
                </div>
            `;

            card.querySelector(".favourite-btn").addEventListener(
                "click",
                function (event) {
                    event.stopPropagation();
                    toggleFavourite(memory.id);
                }
            );

            card.querySelector(".view-btn").addEventListener(
                "click",
                function (event) {
                    event.stopPropagation();
                    openMemory(memory.id);
                }
            );

            card.querySelector(".delete-btn").addEventListener(
                "click",
                function (event) {
                    event.stopPropagation();
                    deleteMemory(memory.id);
                }
            );

            card.addEventListener("click", function () {
                openMemory(memory.id);
            });

            memoryContainer.appendChild(card);
        });
    }

    function toggleFavourite(id) {
        const memory = memories.find(item => item.id === id);

        if (!memory) return;

        memory.favourite = !memory.favourite;
        saveMemories();
        displayMemories();
    }

    function deleteMemory(id) {
        const confirmed = confirm("Are you sure you want to delete this memory?");

        if (!confirmed) return;

        memories = memories.filter(memory => memory.id !== id);
        saveMemories();
        displayMemories();
        renderCalendar();
        memoryModal.hidden = true;
    }

    // Open a memory
    function openMemory(id) {
        const memory = memories.find(item => item.id === id);

        if (!memory) return;

        const images = getMemoryImages(memory);

        const galleryHTML = images.map(image =>
            `<img src="${image}" alt="Memory photograph">`
        ).join("");

        const tagsHTML = (memory.tags || [])
            .map(tag => `<span class="tag">#${escapeHTML(tag)}</span>`)
            .join("");

        modalBody.innerHTML = `
            <p class="card-meta">
                ${escapeHTML(memory.category)} · ${escapeHTML(memory.date)}
            </p>
            <h2>${escapeHTML(memory.title)}</h2>
            <div class="modal-gallery">${galleryHTML}</div>
            <p class="modal-description">
                ${escapeHTML(memory.description)}
            </p>
            <div class="card-tags">${tagsHTML}</div>
            <div class="form-actions">
                <button id="modalFavouriteBtn" class="secondary-btn" type="button">
                    ${memory.favourite ? "♥ Remove favourite" : "♡ Add favourite"}
                </button>
                <button id="modalEditBtn" class="primary-btn" type="button">
                    Edit memory
                </button>
                <button id="modalDeleteBtn" class="secondary-btn" type="button">
                    Delete
                </button>
            </div>
        `;

        memoryModal.hidden = false;

        document.getElementById("modalFavouriteBtn")
            .addEventListener("click", function () {
                toggleFavourite(id);
                openMemory(id);
            });

        document.getElementById("modalEditBtn")
            .addEventListener("click", function () {
                memoryModal.hidden = true;
                editMemory(id);
            });

        document.getElementById("modalDeleteBtn")
            .addEventListener("click", function () {
                deleteMemory(id);
            });
    }

    function editMemory(id) {
        const memory = memories.find(item => item.id === id);

        if (!memory) return;

        editingMemoryId = id;

        titleInput.value = memory.title;
        dateInput.value = memory.date;
        categoryInput.value = memory.category;
        descriptionInput.value = memory.description;
        tagsInput.value = (memory.tags || []).join(", ");

        selectedImages = getMemoryImages(memory).map(function (image) {
            return {
                id: String(Date.now() + Math.random()),
                file: null,
                data: image
            };
        });

        renderImagePreviews();

        formTitle.textContent = "Edit your memory";
        memoryForm.querySelector(".save-btn").textContent = "Update memory ↗";
        formMessage.textContent = "";

        formSection.hidden = false;
        formSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // Modal controls
    modalCloseBtn.addEventListener("click", function () {
        memoryModal.hidden = true;
    });

    memoryModal.addEventListener("click", function (event) {
        if (event.target === memoryModal) {
            memoryModal.hidden = true;
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            memoryModal.hidden = true;
        }
    });

    // Search and filters
    searchInput.addEventListener("input", displayMemories);
    categoryFilter.addEventListener("change", displayMemories);
    favouriteFilter.addEventListener("change", displayMemories);

    clearFiltersBtn.addEventListener("click", function () {
        searchInput.value = "";
        categoryFilter.value = "All";
        favouriteFilter.value = "All";
        selectedDate = null;

        displayMemories();
        renderCalendar();
        updateDateFilterMessage();
    });

    // Calendar
    function renderCalendar() {
        calendarGrid.innerHTML = "";

        const monthName = new Date(
            calendarYear,
            calendarMonthIndex
        ).toLocaleString("en-US", {
            month: "long",
            year: "numeric"
        });

        calendarMonth.textContent = monthName;

        const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

        weekdays.forEach(function (day) {
            const heading = document.createElement("div");
            heading.className = "calendar-weekday";
            heading.textContent = day;
            calendarGrid.appendChild(heading);
        });

        const firstDay = new Date(
            calendarYear,
            calendarMonthIndex,
            1
        ).getDay();

        const totalDays = new Date(
            calendarYear,
            calendarMonthIndex + 1,
            0
        ).getDate();

        for (let i = 0; i < firstDay; i++) {
            calendarGrid.appendChild(document.createElement("div"));
        }

        for (let day = 1; day <= totalDays; day++) {
            const dateString = [
                calendarYear,
                String(calendarMonthIndex + 1).padStart(2, "0"),
                String(day).padStart(2, "0")
            ].join("-");

            const button = document.createElement("button");
            button.type = "button";
            button.className = "calendar-day";
            button.textContent = day;

            if (memories.some(memory => memory.date === dateString)) {
                button.classList.add("has-memory");
            }

            if (selectedDate === dateString) {
                button.classList.add("selected");
            }

            button.addEventListener("click", function () {
                selectedDate = dateString;
                displayMemories();
                renderCalendar();
                updateDateFilterMessage();
            });

            calendarGrid.appendChild(button);
        }
    }

    prevMonthBtn.addEventListener("click", function () {
        calendarMonthIndex--;

        if (calendarMonthIndex < 0) {
            calendarMonthIndex = 11;
            calendarYear--;
        }

        renderCalendar();
    });

    nextMonthBtn.addEventListener("click", function () {
        calendarMonthIndex++;

        if (calendarMonthIndex > 11) {
            calendarMonthIndex = 0;
            calendarYear++;
        }

        renderCalendar();
    });

    clearDateBtn.addEventListener("click", function () {
        selectedDate = null;
        displayMemories();
        renderCalendar();
        updateDateFilterMessage();
    });

    function updateDateFilterMessage() {
        dateFilterMessage.textContent = selectedDate
            ? "Showing memories from " + selectedDate
            : "Select a date to find memories from that day.";
    }

    // Initial page setup
    displayMemories();
    renderCalendar();
    updateDateFilterMessage();

});
