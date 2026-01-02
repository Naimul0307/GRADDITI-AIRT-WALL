    function getQueryParam(param) {
      const urlParams = new URLSearchParams(window.location.search);
      return urlParams.get(param);
    }

    const fileName = getQueryParam("file");
    const previewContainer = document.getElementById("previewContainer");
    if (fileName) {
      const img = document.createElement("img");
      img.src = `/images/${fileName}`;
      previewContainer.appendChild(img);
    } else {
      previewContainer.innerHTML = "<p>No image found!</p>";
    }

    const emailModal = document.getElementById("emailModal");
    const successModal = document.getElementById("successModal");
    const errorModal = document.getElementById("errorModal");
    const errorMessageDiv = document.getElementById("errorMessage");
    const loaderWrapper = document.getElementById("loaderWrapper");

    document.getElementById("emailBtn").onclick = () => { emailModal.style.display = "flex"; };
    document.getElementById("closeModal").onclick = () => { emailModal.style.display = "none"; };
   
    function showSuccessModal(duration = 2000) {
      successModal.style.display = "flex";
      setTimeout(() => {
        successModal.style.display = "none";
        window.location.href = `/templates/preview.html?file=${fileName}`;
      }, duration);
    }

    function showErrorModal(message, duration = 3000) {
      errorMessageDiv.textContent = message || "Failed to send email!";
      errorModal.style.display = "flex";
      setTimeout(() => { errorModal.style.display = "none"; }, duration);
    }

    const sendBtn = document.getElementById("sendEmailBtn");
    sendBtn.onclick = async () => {
      const email = document.getElementById("emailInput").value.trim();
      if (!email) return alert("Please enter a valid email address.");

      // Hide modal content, show loader
      emailModal.querySelector(".modal-content").style.display = "none";
      loaderWrapper.style.display = "flex";

      try {
        const res = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, fileName })
        });
        const data = await res.json();

        loaderWrapper.style.display = "none";
        emailModal.querySelector(".modal-content").style.display = "flex";

        if (data.success) {
          emailModal.style.display = "none";
          showSuccessModal();
        } else {
          showErrorModal(data.error || "Failed to send email.");
        }
      } catch (err) {
        loaderWrapper.style.display = "none";
        emailModal.querySelector(".modal-content").style.display = "flex";
        console.error(err);
        showErrorModal("Error sending email.");
      }
    };

    const printBtn = document.getElementById("printBtn");

    printBtn.onclick = async () => {
      if (!fileName) return alert("No image to print!");

      try {
        // Step 0: Get printer from config
        const configRes = await fetch("/api/config");
        const config = await configRes.json();
        const printerName = config.defaultPrinter;
        if (!printerName) return alert("No default printer found!");

        // Step 1: Prepare PDF
        const res1 = await fetch("/api/prepare-print", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName })
        });
        const data1 = await res1.json();

        if (!data1.success) return alert("Failed to prepare PDF for printing.");

        // Step 2: Send PDF to printer
        const res2 = await fetch("/api/print-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pdfPath: data1.pdfPath, printerName })
        });
        const data2 = await res2.json();

        if (data2.success) 
          console.log("Image sent to printer successfully!");
        else alert("Failed to print: " + data2.error);

      } catch (err) {
        console.error(err);
        console.error("Error while printing.");
      }
    };

