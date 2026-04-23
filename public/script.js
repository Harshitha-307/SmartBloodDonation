const sections = ["homeCard", "donateCard", "requestCard", "dashboardCard", "resultCard"];

function showSection(sectionId) {
  sections.forEach((id) => {
    document.getElementById(id).classList.toggle("hidden", id !== sectionId);
  });
  clearMessage();
  if (sectionId === "dashboardCard") {
    loadDashboard();
  }
}

function clearMessage() {
  ["donorMessage", "requestMessage", "searchMessage", "matchMessage"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = "";
      el.className = "message";
    }
  });
}

function submitDonor(event) {
  event.preventDefault();

  const donor = {
    name: document.getElementById("donorName").value.trim(),
    phone: document.getElementById("donorPhone").value.trim(),
    email: document.getElementById("donorEmail").value.trim(),
    bloodGroup: document.getElementById("donorBloodGroup").value,
    location: document.getElementById("donorLocation").value.trim(),
    age: document.getElementById("donorAge").value,
    weight: document.getElementById("donorWeight").value,
    lastDonationDate: document.getElementById("donorLastDonation").value,
    healthCondition: document.getElementById("healthCondition").value,
  };

  const messageEl = document.getElementById("donorMessage");

  if (!donor.name || !donor.phone || !donor.email || !donor.bloodGroup || !donor.location || !donor.age || !donor.weight || !donor.lastDonationDate || !donor.healthCondition) {
    return setMessage(messageEl, "Please fill in all fields.", false);
  }

  if (Number(donor.age) < 18 || Number(donor.age) > 65) {
    return setMessage(messageEl, "Age must be between 18 and 65.", false);
  }

  if (Number(donor.weight) < 50) {
    return setMessage(messageEl, "Weight must be at least 50 kg.", false);
  }

  const donationDate = new Date(donor.lastDonationDate);
  const diffDays = Math.floor((Date.now() - donationDate.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 90) {
    return setMessage(messageEl, "Last donation date must be at least 90 days ago.", false);
  }

  fetch("/register-donor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donor),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.error) {
        setMessage(messageEl, data.error, false);
      } else {
        setMessage(messageEl, "Donor registered successfully.", true);
        document.getElementById("donorForm").reset();
      }
    })
    .catch(() => setMessage(messageEl, "Unable to submit donor data. Try again.", false));
}

function submitRequest(event) {
  event.preventDefault();

  const request = {
    name: document.getElementById("requestName").value.trim(),
    phone: document.getElementById("requestPhone").value.trim(),
    bloodGroupNeeded: document.getElementById("requestBloodGroup").value,
    location: document.getElementById("requestLocation").value.trim(),
    urgencyLevel: document.getElementById("urgencyLevel").value,
  };

  const messageEl = document.getElementById("requestMessage");

  if (!request.name || !request.phone || !request.bloodGroupNeeded || !request.location || !request.urgencyLevel) {
    return setMessage(messageEl, "Please fill in all fields.", false);
  }

  fetch("/request-blood", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.error) {
        setMessage(messageEl, data.error, false);
      } else {
        setMessage(messageEl, data.message, true);
        document.getElementById("requestForm").reset();
        showResults(data.matchedDonors, data.message);
      }
    })
    .catch(() => setMessage(messageEl, "Unable to submit blood request. Try again.", false));
}

function showResults(donors, message) {
  showSection("resultCard");
  document.getElementById("matchMessage").textContent = message;
  const tableBody = document.getElementById("resultList");
  tableBody.innerHTML = "";

  if (!donors || donors.length === 0) {
    tableBody.innerHTML = `<tr><td colspan=4>No matching donors found nearby.</td></tr>`;
    return;
  }

  donors.forEach((donor) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${donor.name}</td>
      <td>${donor.bloodGroup}</td>
      <td>${donor.location}</td>
      <td>${donor.phone}</td>
    `;
    tableBody.appendChild(row);
  });
}

function loadDashboard() {
  const group = document.getElementById("searchBloodGroup").value;
  const location = document.getElementById("searchLocation").value.trim();
  const url = `/search-donors?bloodGroup=${encodeURIComponent(group)}&location=${encodeURIComponent(location)}`;

  fetch(url)
    .then((response) => response.json())
    .then((data) => {
      const tableBody = document.getElementById("dashboardBody");
      const searchMessage = document.getElementById("searchMessage");
      searchMessage.textContent = "";
      tableBody.innerHTML = "";

      if (!data || data.length === 0) {
        tableBody.innerHTML = `<tr><td colspan=6>No donors found. Register now to help others.</td></tr>`;
        return;
      }

      data.forEach((donor) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${donor.name}</td>
          <td>${donor.bloodGroup}</td>
          <td>${donor.location}</td>
          <td>${donor.age}</td>
          <td>${donor.weight}</td>
          <td>${donor.phone}</td>
        `;
        tableBody.appendChild(row);
      });
    })
    .catch(() => {
      document.getElementById("searchMessage").textContent = "Unable to load donors.";
    });
}

function setMessage(el, text, isSuccess) {
  el.textContent = text;
  el.className = isSuccess ? "message success" : "message error";
}

function backToHome() {
  showSection("homeCard");
}

showSection("homeCard");
