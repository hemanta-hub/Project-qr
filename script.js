
const $ = (id) => document.getElementById(id);

let uploadedPhoto = "";
let currentCard = null;
let currentQR = null;

// Compress uploaded image so the QR URL is smaller.
function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select an image file."));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Could not read the image."));

    reader.onload = (event) => {
      const img = new Image();

      img.onerror = () => reject(new Error("Invalid image file."));

      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 100;

        let width = img.width;
        let height = img.height;

        if (width > height) {
          height = Math.round(height * maxSize / width);
          width = maxSize;
        } else {
          width = Math.round(width * maxSize / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", 0.35));
      };

      img.src = event.target.result;
    };

    reader.readAsDataURL(file);
  });
}

// Upload and preview profile photo.
$("photo").addEventListener("change", async (event) => {
  const file = event.target.files[0];

  if (!file) {
    uploadedPhoto = "";
    $("photoPreview").style.display = "none";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Please select an image smaller than 5 MB.");
    event.target.value = "";
    return;
  }

  try {
    uploadedPhoto = await compressImage(file);

    $("photoPreview").src = uploadedPhoto;
    $("photoPreview").style.display = "block";
  } catch (error) {
    alert(error.message);
    event.target.value = "";
  }
});

function getFormData() {
  return {
    name: $("name").value.trim(),
    designation: $("designation").value.trim(),
    company: $("company").value.trim(),
    bio: $("bio").value.trim(),
    photo: uploadedPhoto,
    phone: $("phone").value.trim(),
    whatsapp: $("whatsapp").value.trim(),
    email: $("email").value.trim(),
    website: $("website").value.trim(),
    address: $("address").value.trim(),
    instagram: $("instagram").value.trim(),
    linkedin: $("linkedin").value.trim()
  };
}

function normalizeUrl(value) {
  if (!value) return "";

  const input = value.trim();

  try {
    const url = new URL(
      /^https?:\/\//i.test(input) ? input : `https://${input}`
    );

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function normalizePhone(value) {
  return value.replace(/[^\d+]/g, "");
}

function safeText(elementId, value) {
  $(elementId).textContent = value || "";
}

function addAction(container, label, href) {
  if (!href) return;

  const link = document.createElement("a");
  link.className = "action-link";
  link.textContent = label;
  link.href = href;

  if (href.startsWith("http")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }

  container.appendChild(link);
}

function addSocialLink(container, label, value) {
  const url = normalizeUrl(value);
  if (!url) return;

  const link = document.createElement("a");
  link.textContent = label;
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  container.appendChild(link);
}

// Display the visiting card.
function displayCard(data) {
  $("generatorSection").classList.add("hidden");
  $("profileSection").classList.remove("hidden");

  $("pPhoto").src = data.photo || "https://placehold.co/200x200?text=Profile";
  safeText("pName", data.name);
  safeText("pDesignation", data.designation);
  safeText("pCompany", data.company);
  safeText("pBio", data.bio);

  const actions = $("profileActions");
  actions.replaceChildren();

  const phone = normalizePhone(data.phone);
  const whatsapp = normalizePhone(data.whatsapp);

  addAction(actions, "Call", phone ? `tel:${phone}` : "");
  addAction(
    actions,
    "WhatsApp",
    whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, "")}` : ""
  );
  addAction(actions, "Email", data.email ? `mailto:${data.email}` : "");
  addAction(actions, "Website", normalizeUrl(data.website));

  const phoneRow = $("pPhone");
  phoneRow.replaceChildren();

  if (data.phone) {
    phoneRow.textContent = "Phone: ";
    const phoneLink = document.createElement("a");
    phoneLink.href = `tel:${phone}`;
    phoneLink.textContent = data.phone;
    phoneRow.appendChild(phoneLink);
  }

  const emailRow = $("pEmail");
  emailRow.replaceChildren();

  if (data.email) {
    emailRow.textContent = "Email: ";
    const emailLink = document.createElement("a");
    emailLink.href = `mailto:${data.email}`;
    emailLink.textContent = data.email;
    emailRow.appendChild(emailLink);
  }

  safeText("pAddress", data.address ? `Address: ${data.address}` : "");

  const social = $("socialLinks");
  social.replaceChildren();

  addSocialLink(social, "Instagram", data.instagram);
  addSocialLink(social, "LinkedIn", data.linkedin);
}

// Generate a VCF contact file.
function saveContact() {
  if (!currentCard) return;

  const d = currentCard;

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVcf(d.name)}`,
    `TITLE:${escapeVcf(d.designation)}`,
    `ORG:${escapeVcf(d.company)}`,
    `TEL;TYPE=CELL:${escapeVcf(d.phone)}`,
    `EMAIL:${escapeVcf(d.email)}`,
    `ADR;TYPE=WORK:;;${escapeVcf(d.address)}`,
    `URL:${escapeVcf(d.website)}`,
    "END:VCARD"
  ];

  const blob = new Blob([lines.join("\r\n")], {
    type: "text/vcard;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = `${(d.name || "contact").replace(/[^\w-]+/g, "_")}.vcf`;

  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

function escapeVcf(value = "") {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

$("saveContact").addEventListener("click", saveContact);

// Create a shareable URL containing the card data.

function createCardUrl(data) {
  const url = new URL(window.location.href);

  url.search = "";
  url.hash = "";

  url.searchParams.set("card", JSON.stringify(data));

  return url.href;
}


// Generate QR code.
$("cardForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const data = getFormData();

  if (!data.name) {
    alert("Please enter your name.");
    return;
  }

  currentCard = data;

  const cardUrl = createCardUrl(data);
  const qrContainer = $("qrcode");

  qrContainer.replaceChildren();

  try {
    currentQR = new QRCode(qrContainer, {
      text: cardUrl,
      width: 260,
      height: 260,
      colorDark: "#111827",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.L
    });

    $("qrResult").classList.remove("hidden");

    const warning = $("qrWarning");

    if (cardUrl.length > 1800) {
      warning.textContent =
        "This QR contains a lot of data. Some phones may have difficulty scanning it. For reliable sharing, use a hosted profile page with a short URL.";
    } else {
      warning.textContent =
        "Test this QR code on another phone before printing or sharing it.";
    }

    $("qrResult").scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    console.error(error);
    alert("Could not generate QR code. Try a smaller image or fewer details.");
  }
});

// Download QR as PNG.
$("downloadQR").addEventListener("click", () => {
  const canvas = $("qrcode").querySelector("canvas");
  const img = $("qrcode").querySelector("img");

  let imageUrl = "";

  if (canvas) {
    imageUrl = canvas.toDataURL("image/png");
  } else if (img) {
    imageUrl = img.src;
  }

  if (!imageUrl) {
    alert("Generate the QR code first.");
    return;
  }

  const link = document.createElement("a");
  link.href = imageUrl;
  link.download = "my-digital-visiting-card-qr.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
});

// Return to edit form.
$("editCard").addEventListener("click", () => {
  $("qrResult").classList.add("hidden");
  $("generatorSection").classList.remove("hidden");
  $("profileSection").classList.add("hidden");
});

// When another person scans the QR, load the card.
function loadCardFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const encodedCard = params.get("card");

  if (!encodedCard) return;

  try {
    const data = JSON.parse(encodedCard);

    if (!data || typeof data !== "object" || !data.name) {
      throw new Error("Invalid visiting card data.");
    }

    displayCard(data);
  } catch (error) {
    console.error(error);
    alert("This visiting card link is invalid or damaged.");
  }
}

loadCardFromUrl();
