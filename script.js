// ==================================================
// 1. GLOBAL VARIABLES
// ==================================================

let classes = [];

let mobileNetModel = null;

let classifier = null;

let training = false;

let recognitionRunning = false;

let cameraStream = null;

let cameraVideo = null;

let cameraBusy = false;

let recognitionTimer = null;

const INPUT_SIZE = 224;


// ==================================================
// 2. INITIALIZE AI ENGINE
// ==================================================

async function initialize() {

    try {

        setStatus("Loading TensorFlow.js...");

        await tf.ready();

        setStatus("Loading MobileNet...");

        mobileNetModel = await mobilenet.load({
            version: 2,
            alpha: 1.0
        });

        setStatus("● AI engine ready");

        updateButtons();

        console.log("TensorFlow backend:", tf.getBackend());

        console.log("MobileNet loaded successfully.");

    } catch (error) {

        console.error("Initialization error:", error);

        setStatus("● AI engine failed");

        document.getElementById("trainingStatus").textContent =
            error.message;

        alert("AI engine initialization failed: " + error.message);

    }

}


function setStatus(message) {

    document.getElementById("systemStatus").textContent =
        message;

}


// ==================================================
// 3. INVALIDATE OLD CLASSIFIER
// ==================================================

function invalidateClassifier() {

    if (recognitionRunning) {
        stopRecognition();
    }

    if (classifier) {
        classifier.dispose();
        classifier = null;
    }

    document.getElementById("progress").style.width = "0%";

    document.getElementById("trainingAccuracy").textContent = "";

    document.getElementById("trainingStatus").textContent =
        "Dataset changed. Train your model again.";

    document.getElementById("topPrediction").textContent =
        "Waiting...";

    document.getElementById("topConfidence").textContent =
        "No prediction available";

    document.getElementById("cameraResult").innerHTML =
        '<div class="empty">Train your updated model to recognize objects.</div>';

    updateButtons();

}


// ==================================================
// 4. ADD CLASS
// ==================================================

function addClass() {

    const input = document.getElementById("className");

    const name = input.value.trim();

    if (!name) {

        alert("Please enter a class name.");

        return;

    }

    const exists = classes.some(
        item => item.name.toLowerCase() === name.toLowerCase()
    );

    if (exists) {

        alert("This class already exists.");

        return;

    }

    invalidateClassifier();

    classes.push({
        name: name,
        images: []
    });

    input.value = "";

    renderClasses();

    updateButtons();

}


// ==================================================
// 5. RENDER CLASSES
// ==================================================

function renderClasses() {

    const container =
        document.getElementById("classContainer");

    container.innerHTML = "";

    classes.forEach((item, index) => {

        const box = document.createElement("div");

        box.className = "class-item";

        const top = document.createElement("div");

        top.className = "class-top";

        const title = document.createElement("h3");

        title.textContent = item.name;

        const remove = document.createElement("button");

        remove.className = "red";

        remove.textContent = "Remove";

        remove.onclick = () => removeClass(index);

        top.appendChild(title);

        top.appendChild(remove);


        const upload = document.createElement("input");

        upload.type = "file";

        upload.accept = "image/*";

        upload.multiple = true;

        upload.addEventListener("change", event => {

            addImages(index, event.target.files);

            event.target.value = "";

        });


        const count = document.createElement("div");

        count.className = "count";

        count.textContent =
            item.images.length + " images added";


        const thumbnails = document.createElement("div");

        thumbnails.className = "image-list";


        item.images.forEach((image, imageIndex) => {

            const wrapper = document.createElement("div");

            wrapper.style.position = "relative";

            const img = document.createElement("img");

            img.src = image.url;

            img.title = image.fileName;

            const deleteImage = document.createElement("button");

            deleteImage.className = "red";

            deleteImage.textContent = "×";

            deleteImage.title = "Remove image";

            deleteImage.style.position = "absolute";

            deleteImage.style.top = "-9px";

            deleteImage.style.right = "-7px";

            deleteImage.style.padding = "3px 6px";

            deleteImage.onclick = () => {

                removeImage(index, imageIndex);

            };

            wrapper.appendChild(img);

            wrapper.appendChild(deleteImage);

            thumbnails.appendChild(wrapper);

        });


        box.appendChild(top);

        box.appendChild(upload);

        box.appendChild(count);

        box.appendChild(thumbnails);

        container.appendChild(box);

    });

}


// ==================================================
// 6. LOAD MULTIPLE TRAINING IMAGES
// ==================================================

async function addImages(index, files) {

    const selected = Array.from(files).filter(file =>
        file.type.startsWith("image/")
    );

    if (!selected.length) {

        alert("Please select valid image files.");

        return;

    }

    invalidateClassifier();

    let added = 0;

    for (const file of selected) {

        const url = URL.createObjectURL(file);

        try {

            const image = new Image();

            await new Promise((resolve, reject) => {

                image.onload = resolve;

                image.onerror = reject;

                image.src = url;

            });

            classes[index].images.push({

                element: image,

                url: url,

                fileName: file.name

            });

            added++;

        } catch (error) {

            URL.revokeObjectURL(url);

            console.error("Image loading error:", file.name, error);

        }

    }

    renderClasses();

    updateButtons();

    document.getElementById("trainingStatus").textContent =
        added + " images added successfully.";

}


// ==================================================
// 7. REMOVE IMAGE
// ==================================================

function removeImage(classIndex, imageIndex) {

    invalidateClassifier();

    const image = classes[classIndex].images[imageIndex];

    URL.revokeObjectURL(image.url);

    classes[classIndex].images.splice(imageIndex, 1);

    renderClasses();

    updateButtons();

}


// ==================================================
// 8. REMOVE CLASS
// ==================================================

function removeClass(index) {

    invalidateClassifier();

    classes[index].images.forEach(image => {

        URL.revokeObjectURL(image.url);

    });

    classes.splice(index, 1);

    renderClasses();

    updateButtons();

}


// ==================================================
// 9. IMAGE PREPROCESSING
// ==================================================

function prepareImage(source) {

    const width =
        source.naturalWidth ||
        source.videoWidth ||
        source.width;

    const height =
        source.naturalHeight ||
        source.videoHeight ||
        source.height;

    if (!width || !height) {

        throw new Error("Invalid image dimensions.");

    }

    const canvas = document.createElement("canvas");

    canvas.width = INPUT_SIZE;

    canvas.height = INPUT_SIZE;

    const context = canvas.getContext("2d");

    // Background padding
    context.fillStyle = "#808080";

    context.fillRect(
        0,
        0,
        INPUT_SIZE,
        INPUT_SIZE
    );

    // Preserve aspect ratio
    const scale = Math.min(
        INPUT_SIZE / width,
        INPUT_SIZE / height
    );

    const newWidth = width * scale;

    const newHeight = height * scale;

    // Center image
    const x = (INPUT_SIZE - newWidth) / 2;

    const y = (INPUT_SIZE - newHeight) / 2;

    // Draw image without distortion
    context.drawImage(
        source,
        0,
        0,
        width,
        height,
        x,
        y,
        newWidth,
        newHeight
    );

    return canvas;

}


// ==================================================
// 10. FEATURE EXTRACTION
// ==================================================

function extractFeatures(source) {

    const canvas = prepareImage(source);

    return tf.tidy(() => {

        // MobileNet performs its own RGB normalization.
        // Do not manually normalize the pixels again.

        const features = mobileNetModel.infer(
            canvas,
            true
        );

        // Keep the complete feature tensor.
        // No invalid axis reduction.

        return features.clone();

    });

}


// ==================================================
// 11. CHECK DATASET
// ==================================================

function validateDataset() {

    if (classes.length < 2) {

        alert("Please create at least two classes.");

        return false;

    }

    for (const item of classes) {

        if (item.images.length < 2) {

            alert(
                "Please add at least two images to every class. " +
                "Class missing images: " + item.name
            );

            return false;

        }

    }

    return true;

}


// ==================================================
// 12. UPDATE BUTTONS
// ==================================================

function updateButtons() {

    const ready = classes.length >= 2 &&
        classes.every(item => item.images.length >= 2);

    document.getElementById("trainBtn").disabled =
        !ready || !mobileNetModel || training;

    document.getElementById("saveBtn").disabled =
        !classifier || training;

    document.getElementById("labelsBtn").disabled =
        !classifier || training;

    document.getElementById("cameraStart").disabled =
        !classifier || training || recognitionRunning;

    document.getElementById("cameraStop").disabled =
        !recognitionRunning;

}


// ==================================================
// 13. TRAIN MODEL
// ==================================================

async function trainModel() {

    if (training) return;

    if (!mobileNetModel) {

        alert("Please wait for the AI engine to load.");

        return;

    }

    if (!validateDataset()) return;

    if (recognitionRunning) {
        stopRecognition();
    }

    training = true;

    updateButtons();

    let xs = null;

    let ys = null;

    let labelTensor = null;

    let newClassifier = null;

    try {

        if (classifier) {

            classifier.dispose();

            classifier = null;

        }

        document.getElementById("progress").style.width = "0%";

        document.getElementById("trainingAccuracy").textContent = "";

        const features = [];

        const labels = [];

        const total = classes.reduce(
            (sum, item) => sum + item.images.length,
            0
        );

        let processed = 0;


        // EXTRACT FEATURES

        document.getElementById("trainingStatus").textContent =
            "Extracting image features...";

        for (
            let classIndex = 0;
            classIndex < classes.length;
            classIndex++
        ) {

            for (const image of classes[classIndex].images) {

                const feature = extractFeatures(image.element);

                // MobileNet produces a [1, featureCount] tensor.
                // Convert it to a plain numeric feature vector.

                features.push(
                    Array.from(feature.dataSync())
                );

                feature.dispose();

                labels.push(classIndex);

                processed++;

                const percentage =
                    (processed / total) * 45;

                document.getElementById("progress").style.width =
                    percentage + "%";

                document.getElementById("trainingStatus").textContent =
                    "Processing images: " + processed +
                    " / " + total;

                // Allow browser UI to update
                await tf.nextFrame();

            }

        }


        // BUILD FEATURE AND LABEL TENSORS

        xs = tf.tensor2d(features, [total, features[0].length]);

        // IMPORTANT FIX:
        // Convert integer class labels to one-hot FLOAT32 labels.
        // This avoids the int32 floor error in the loss calculation.

        labelTensor = tf.tensor1d(labels, "int32");

        ys = tf.oneHot(
            labelTensor,
            classes.length
        ).toFloat();


        // BUILD CLASSIFICATION MODEL

        newClassifier = tf.sequential();

        newClassifier.add(tf.layers.dense({

            inputShape: [features[0].length],

            units: 128,

            activation: "relu"

        }));

        newClassifier.add(tf.layers.dropout({

            rate: 0.2

        }));

        newClassifier.add(tf.layers.dense({

            units: classes.length,

            activation: "softmax"

        }));


        // COMPILE MODEL

        newClassifier.compile({

            optimizer: tf.train.adam(0.001),

            loss: "categoricalCrossentropy",

            metrics: ["accuracy"]

        });


        // TRAIN

        document.getElementById("trainingStatus").textContent =
            "Training your AI classifier...";

        await newClassifier.fit(xs, ys, {

            epochs: 30,

            batchSize: Math.min(8, total),

            shuffle: true,

            callbacks: {

                onEpochEnd: async (epoch, logs) => {

                    const percentage =
                        45 + ((epoch + 1) / 30) * 55;

                    document.getElementById("progress").style.width =
                        percentage + "%";

                    document.getElementById("trainingStatus").textContent =
                        "Training epoch " + (epoch + 1) + " / 30";

                    const accuracy =
                        logs.acc ?? logs.accuracy ?? 0;

                    document.getElementById("trainingAccuracy").textContent =
                        "Training accuracy: " +
                        (accuracy * 100).toFixed(2) + "%";

                    await tf.nextFrame();

                }

            }

        });


        // SET TRAINED CLASSIFIER

        classifier = newClassifier;

        newClassifier = null;

        document.getElementById("progress").style.width = "100%";

        document.getElementById("trainingStatus").textContent =
            "✓ Model training completed successfully!";

        setStatus("● Model trained successfully");

        document.getElementById("topPrediction").textContent =
            "Ready for recognition";

        document.getElementById("topConfidence").textContent =
            "Start your camera to detect objects.";

        document.getElementById("cameraResult").innerHTML =
            '<div class="empty">Your model is ready. Start the camera to recognize objects.</div>';

        console.log("Model training completed.");

    } catch (error) {

        console.error("Training error:", error);

        if (newClassifier) {

            newClassifier.dispose();

        }

        if (classifier) {

            classifier.dispose();

            classifier = null;

        }

        document.getElementById("trainingStatus").textContent =
            "Training failed: " + error.message;

        setStatus("● Training failed");

        alert("Training failed: " + error.message);

    } finally {

        if (xs) xs.dispose();

        if (ys) ys.dispose();

        if (labelTensor) labelTensor.dispose();

        training = false;

        updateButtons();

    }

}


// ==================================================
// 14. START CAMERA
// ==================================================

async function startRecognition() {

    if (!classifier) {

        alert("Train your model first.");

        return;

    }

    if (recognitionRunning) return;

    try {

        cameraStream = await navigator.mediaDevices.getUserMedia({

            video: {
                facingMode: "environment"
            },

            audio: false

        });

        const preview =
            document.getElementById("cameraPreview");

        preview.innerHTML = "";

        cameraVideo = document.createElement("video");

        cameraVideo.autoplay = true;

        cameraVideo.playsInline = true;

        cameraVideo.muted = true;

        cameraVideo.srcObject = cameraStream;

        preview.appendChild(cameraVideo);

        await cameraVideo.play();

        recognitionRunning = true;

        setStatus("● Live recognition active");

        updateButtons();

        recognitionLoop();

    } catch (error) {

        console.error("Camera error:", error);

        stopRecognition();

        alert(
            "Unable to access camera: " + error.message
        );

    }

}


// ==================================================
// 15. LIVE RECOGNITION LOOP
// ==================================================

async function recognitionLoop() {

    if (!recognitionRunning || !cameraVideo) return;

    if (cameraBusy) return;

    cameraBusy = true;

    try {

        if (cameraVideo.readyState >= 2) {

            // Same preprocessing as training images.
            // Different camera dimensions are supported.

            const feature = extractFeatures(cameraVideo);

            const output = classifier.predict(feature);

            const scores = await output.data();

            feature.dispose();

            output.dispose();

            displayResults(scores);

        }

    } catch (error) {

        console.error("Recognition error:", error);

        stopRecognition();

        alert("Recognition error: " + error.message);

        return;

    } finally {

        cameraBusy = false;

    }

    if (recognitionRunning) {

        recognitionTimer = setTimeout(
            recognitionLoop,
            150
        );

    }

}


// ==================================================
// 16. DISPLAY PREDICTIONS
// ==================================================


function displayResults(scores) {

    const MIN_CONFIDENCE = 0.65;
    const MIN_MARGIN = 0.15;

    // Sort predictions from highest to lowest
    const sorted = classes.map((item, index) => ({
        name: item.name,
        probability: scores[index]
    })).sort((a, b) => b.probability - a.probability);

    const best = sorted[0];

    const second = sorted[1];

    const container =
        document.getElementById("cameraResult");

    const topPrediction =
        document.getElementById("topPrediction");

    const topConfidence =
        document.getElementById("topConfidence");


    // CHECK 1: Confidence threshold
    const lowConfidence =
        best.probability < MIN_CONFIDENCE;


    // CHECK 2: Difference between top two predictions
    const lowMargin =
        second &&
        (best.probability - second.probability) < MIN_MARGIN;


    // UNKNOWN OBJECT DETECTED
    if (lowConfidence || lowMargin) {

        topPrediction.textContent = "Unknown Object";

        topPrediction.style.color = "#f87171";

        topConfidence.textContent =
            "This object is not trained in the system.";

        container.innerHTML = "";

        const message = document.createElement("div");

        message.style.background = "rgba(220,38,38,0.12)";

        message.style.border = "1px solid #dc5555";

        message.style.padding = "22px";

        message.style.borderRadius = "12px";

        message.style.textAlign = "center";

        const icon = document.createElement("div");

        icon.textContent = "⚠️";

        icon.style.fontSize = "35px";

        const title = document.createElement("h3");

        title.textContent = "Unknown Object";

        title.style.color = "#f87171";

        title.style.margin = "12px 0";

        const description = document.createElement("p");

        description.textContent =
            "This object is not trained in the system.";

        description.style.color = "#fca5a5";

        const suggestion = document.createElement("p");

        suggestion.textContent =
            "Please show an object belonging to a trained class.";

        suggestion.style.color = "#94a3b8";

        suggestion.style.fontSize = "13px";

        suggestion.style.marginTop = "10px";

        message.appendChild(icon);

        message.appendChild(title);

        message.appendChild(description);

        message.appendChild(suggestion);

        container.appendChild(message);

        return;
    }


    // KNOWN OBJECT DETECTED
    topPrediction.textContent = best.name;

    topPrediction.style.color = "#ffffff";

    topConfidence.textContent =
        "Recognition confidence: " +
        (best.probability * 100).toFixed(2) + "%";


    // Display probabilities only for accepted predictions
    container.innerHTML = "";

    sorted.forEach(item => {

        const percentage =
            (item.probability * 100).toFixed(2);

        const row = document.createElement("div");

        row.className = "prediction-row";

        const heading = document.createElement("div");

        heading.className = "prediction-heading";

        const name = document.createElement("span");

        name.textContent = item.name;

        const score = document.createElement("strong");

        score.textContent = percentage + "%";

        heading.appendChild(name);

        heading.appendChild(score);

        const bar = document.createElement("div");

        bar.className = "prediction-bar";

        const fill = document.createElement("div");

        fill.className = "prediction-fill";

        fill.style.width = percentage + "%";

        bar.appendChild(fill);

        row.appendChild(heading);

        row.appendChild(bar);

        container.appendChild(row);

    });

}



// ==================================================
// 17. STOP CAMERA
// ==================================================

function stopRecognition() {

    recognitionRunning = false;

    if (recognitionTimer) {

        clearTimeout(recognitionTimer);

        recognitionTimer = null;

    }

    if (cameraStream) {

        cameraStream.getTracks().forEach(track => {

            track.stop();

        });

        cameraStream = null;

    }

    if (cameraVideo) {

        cameraVideo.srcObject = null;

        cameraVideo = null;

    }

    cameraBusy = false;

    document.getElementById("cameraPreview").innerHTML = `

        <div class="camera-placeholder">

            <div class="icon">📷</div>

            <h3>Camera stopped</h3>

            <p>Click Start Camera to recognize objects.</p>

        </div>

    `;

    setStatus(
        classifier
            ? "● Model ready"
            : "● Camera stopped"
    );

    updateButtons();

}


// ==================================================
// 18. DOWNLOAD TRAINED CLASSIFIER
// ==================================================

async function saveModel() {

    if (!classifier) {

        alert("Train your model first.");

        return;

    }

    try {

        await classifier.save(
            "downloads://visionai-classifier"
        );

        alert(
            "Classifier downloaded successfully.\n\n" +
            "The MobileNet feature extractor is also required " +
            "when loading this classifier."
        );

    } catch (error) {

        console.error(error);

        alert("Model download failed: " + error.message);

    }

}


// ==================================================
// 19. DOWNLOAD CLASS LABELS
// ==================================================

function downloadLabels() {

    if (!classifier) return;

    const labels = {

        modelName: "VisionAI",

        featureExtractor: "MobileNetV2",

        inputSize: INPUT_SIZE,

        classes: classes.map(item => item.name)

    };

    const blob = new Blob(

        [JSON.stringify(labels, null, 2)],

        { type: "application/json" }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "visionai-labels.json";

    link.click();

    URL.revokeObjectURL(url);

}


// ==================================================
// 20. START APPLICATION
// ==================================================

initialize();
