
const form = document.getElementById("invoiceForm");
const $ = id => document.getElementById(id);

let invoiceCounter =
  Number(localStorage.getItem("dhlInvoiceCounter")) || 1;

function value(id) {
  return $(id).value.trim();
}

function money(amount) {
  return "₦" + Number(amount || 0).toLocaleString("en-NG");
}

function formatDate(date) {
  if (!date) return "--";

  return new Date(date + "T00:00:00").toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatTime(time) {
  if (!time) return "--";

  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes));

  return date.toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

function calculateNights() {
  if (!value("checkin") || !value("checkout")) return 0;

  const start = new Date(value("checkin") + "T00:00:00");
  const end = new Date(value("checkout") + "T00:00:00");

  return Math.round((end - start) / 86400000);
}

function calculatePayment() {
  const nights = calculateNights();

  const accommodation =
    nights > 0 ? nights * (Number(value("nightRate")) || 0) : 0;

  const extra = Number(value("extraFee")) || 0;
  const deposit = Number(value("deposit")) || 0;
  const paid = Number(value("paidAmount")) || 0;
  const total = accommodation + extra + deposit;

  return {
    nights,
    accommodation,
    extra,
    deposit,
    paid,
    total,
    balance: total - paid
  };
}

function updateRules() {
  const list = $("outRules");
  list.replaceChildren();

  value("houseRules")
    .split("\n")
    .map(rule => rule.trim())
    .filter(Boolean)
    .forEach(rule => {
      const li = document.createElement("li");
      li.textContent = rule;
      list.appendChild(li);
    });
}

function updateInvoice() {
  $("outCustomer").textContent = value("customer") || "Guest name";
  $("outPhone").textContent = value("customerPhone") || "Phone number";
  $("outEmail").textContent = value("customerEmail") || "Email not provided";

  const guests = Number(value("guestCount")) || 1;

  $("outGuests").textContent =
    guests + (guests === 1 ? " Guest" : " Guests");

  $("outApartment").textContent = value("apartment") || "Apartment name";
  $("outLocation").textContent = value("location") || "Apartment address";

  $("outCheckin").textContent = formatDate(value("checkin"));
  $("outCheckout").textContent = formatDate(value("checkout"));

  $("outCheckinTime").textContent = formatTime(value("checkinTime"));
  $("outCheckoutTime").textContent = formatTime(value("checkoutTime"));

  const p = calculatePayment();

  $("outNights").textContent =
    p.nights + (p.nights === 1 ? " Night" : " Nights");

  $("outAccommodation").textContent = money(p.accommodation);
  $("outExtra").textContent = money(p.extra);
  $("outDeposit").textContent = money(p.deposit);
  $("outTotal").textContent = money(p.total);
  $("outPaid").textContent = money(p.paid);
  $("outBalance").textContent = money(p.balance);

  $("outBank").textContent = value("bankName") || "Not provided";
  $("outAccount").textContent = value("accountName") || "Not provided";
  $("outAccountNumber").textContent =
    value("accountNumber") || "Not provided";

  $("outStatus").textContent = value("paymentStatus").toUpperCase();

  $("outInstructions").textContent =
    value("arrivalInstructions") || "Please contact us for instructions.";

  $("outEmergency").textContent =
    value("emergencyPhone") || "Not provided";

  $("outNotes").textContent =
    value("notes") || "Thank you for choosing DidiHomesLagos.";

  updateRules();

  $("outDate").textContent = new Date().toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

  $("outNumber").textContent =
    "DHL-" + String(invoiceCounter).padStart(4, "0");

  $("outConfirmation").textContent =
    value("paymentStatus") === "Paid"
      ? "BOOKING CONFIRMED • PAYMENT RECEIVED"
      : "BOOKING DETAILS • " + value("paymentStatus").toUpperCase();
}

function validateBooking() {
  const p = calculatePayment();

  if (!value("checkin") || !value("checkout")) {
    alert("Please enter check-in and check-out dates.");
    return false;
  }

  if (p.nights <= 0) {
    alert("Check-out must be after check-in.");
    return false;
  }

  const amounts = [
    value("nightRate"),
    value("extraFee"),
    value("deposit"),
    value("paidAmount")
  ];

  if (amounts.some(n =>
    n !== "" && (!Number.isFinite(Number(n)) || Number(n) < 0)
  )) {
    alert("Please enter valid payment amounts.");
    return false;
  }

  if (p.paid > p.total) {
    alert("Amount paid cannot exceed the total booking amount.");
    return false;
  }

  return true;
}

function bookingIsValid() {
  return form.reportValidity() && validateBooking();
}

// Load PDF library
function loadPDFLibrary() {
  return new Promise((resolve, reject) => {
    if (window.html2pdf) {
      resolve();
      return;
    }

    const script = document.createElement("script");

    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";

    script.onload = resolve;

    script.onerror = () => reject(
      new Error("PDF generator could not load. Check your internet connection.")
    );

    document.head.appendChild(script);
  });
}

// Create a lighter PDF for Android
async function createBookingPDF() {
  await loadPDFLibrary();

  updateInvoice();

  const invoice = $("invoice");

  if (!invoice) {
    throw new Error("Invoice section could not be found.");
  }

  const guest = value("customer")
    .replace(/[^a-z0-9]/gi, "_") || "Guest";

  const number =
    "DHL-" + String(invoiceCounter).padStart(4, "0");

  const filename =
    `DidiHomesLagos_${guest}_${number}.pdf`;

  const options = {
    margin: 8,

    filename,

    image: {
      type: "jpeg",
      quality: 0.85
    },

    html2canvas: {
      scale: 1,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      scrollX: 0,
      scrollY: 0,
      windowWidth: Math.max(invoice.clientWidth, 320),
      logging: false
    },

    jsPDF: {
      unit: "mm",
      format: "a4",
      orientation: "portrait"
    },

    pagebreak: {
      mode: ["css", "legacy"]
    }
  };

  const blob = await html2pdf()
    .set(options)
    .from(invoice)
    .outputPdf("blob");

  return new File([blob], filename, {
    type: "application/pdf"
  });
}

// Download PDF if direct sharing is unavailable
function downloadPDF(pdfFile) {
  const url = URL.createObjectURL(pdfFile);
  const link = document.createElement("a");

  link.href = url;
  link.download = pdfFile.name;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Live invoice preview
form.addEventListener("input", updateInvoice);
form.addEventListener("change", updateInvoice);

// Generate booking confirmation
form.addEventListener("submit", function(event) {
  event.preventDefault();

  if (!bookingIsValid()) return;

  updateInvoice();

  alert("Your booking confirmation is ready!");
});

// Print / Save PDF
$("printBtn").addEventListener("click", function() {
  if (!bookingIsValid()) return;

  updateInvoice();
  window.print();
});

// WhatsApp PDF sharing
$("whatsappBtn").addEventListener("click", async function() {
  if (!bookingIsValid()) return;

  const button = $("whatsappBtn");

  button.disabled = true;

  try {
    const pdfFile = await createBookingPDF();

    if (
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [pdfFile] })
    ) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: "DidiHomesLagos Booking Confirmation",
          text: "Booking confirmation for " + value("customer")
        });
      } catch (shareError) {
        if (shareError.name === "AbortError") {
          return;
        }

        downloadPDF(pdfFile);

        alert(
          "Sharing was unavailable. Your PDF has been downloaded. Attach it in WhatsApp as a document."
        );
      }
    } else {
      downloadPDF(pdfFile);

      alert(
        "Your PDF has been downloaded. Open WhatsApp and attach it as a document."
      );
    }

  } catch (error) {
    alert("PDF creation failed: " + error.message);

  } finally {
    button.disabled = false;
  }
});

updateInvoice();
