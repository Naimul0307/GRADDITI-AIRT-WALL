    let selectedFile = null;

    async function loadImages() {
      const res = await fetch("/api/outline-images");
      const data = await res.json();
      if (!data.success) return;

      const grid = document.getElementById("imageGrid");
      data.images.forEach(path => {
        const img = document.createElement("img");
        img.src = path;
        img.classList.add("thumbnail");

        img.onclick = () => {
          document.querySelectorAll(".thumbnail").forEach(el => el.classList.remove("selected"));
          img.classList.add("selected");
          selectedFile = path;
          document.getElementById("goBtn").disabled = false;
        };

        grid.appendChild(img);
      });
    }

    document.getElementById("goBtn").onclick = () => {
      if (selectedFile) {
        window.location.href = `/index?file=${encodeURIComponent(selectedFile)}`;
      }
    };

    loadImages();