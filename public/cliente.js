const form = document.querySelector("#clientOrderForm");
const message = document.querySelector("#clientMessage");
const prepDate = document.querySelector("#clientPrepDate");
const dateHint = document.querySelector("#clientDateHint");
const customer = document.querySelector("#clientCustomer");
const phone = document.querySelector("#clientPhone");
const deliveryType = document.querySelector("#clientDeliveryType");
const deliveryTypeSection = document.querySelector("#clientDeliveryTypeSection");
const fulfillmentNoticeText = document.querySelector("#clientFulfillmentNoticeText");
const addressSection = document.querySelector("#clientAddressSection");
const address = document.querySelector("#clientAddress");
const district = document.querySelector("#clientDistrict");
const locality = document.querySelector("#clientLocality");
const cabaAddressSection = document.querySelector("#clientCabaAddressSection");
const cabaNeighborhood = document.querySelector("#clientCabaNeighborhood");
const cabaStreet = document.querySelector("#clientCabaStreet");
const cabaStreetNumber = document.querySelector("#clientCabaStreetNumber");
const cabaAddressExtra = document.querySelector("#clientCabaAddressExtra");
const successBox = document.querySelector("#clientSuccess");
const cutoffNotice = document.querySelector("#clientCutoffNotice");
const cutoffText = document.querySelector("#clientCutoffText");
const clientDocuments = document.querySelector("#clientDocuments");
const clientPriceListsGroup = document.querySelector("#clientPriceListsGroup");
const clientOffersGroup = document.querySelector("#clientOffersGroup");
const clientPriceLists = document.querySelector("#clientPriceLists");
const clientOffers = document.querySelector("#clientOffers");
const clientProducePricesGroup = document.querySelector("#clientProducePricesGroup");
const isWholesaleOrder = window.location.pathname.endsWith("/pedido-mayorista.html");
const publicSaleType = isWholesaleOrder ? "Mayorista" : "Minorista";

function applyOrderAudience() {
  if (!isWholesaleOrder) return;
  document.title = "Pedido mayorista | San Cayetano Carnes";
  document.querySelector("#clientBrandEyebrow").textContent = "Pedidos mayoristas";
  document.querySelector("#clientBrandTitle").textContent = "Hacé tu pedido mayorista";
  document.querySelector("#clientBrandIntro").textContent =
    "Elegí productos de las listas mayoristas y Verdulería con el carrito o escribí tu pedido mayorista.";
  document.querySelector("#clientAudienceNotice").setAttribute(
    "aria-label",
    "Formulario exclusivo para pedidos mayoristas"
  );
  document.querySelector("#clientAudienceNoticeText").textContent =
    "Pedido exclusivo para clientes mayoristas.";
  document.querySelector("#clientSubmitButton").textContent =
    "Enviar pedido mayorista";
}

let orderDatePolicy = null;

async function loadClientDocuments() {
  const request = window.ClientRequest?.fetch || fetch;
  await Promise.allSettled([loadSavedDocuments(), loadProducePrices()]);
  clientDocuments.hidden = clientPriceListsGroup.hidden && clientOffersGroup.hidden && (!clientProducePricesGroup || clientProducePricesGroup.hidden);
  async function loadSavedDocuments() {
    try {
      const response = await request("/api/public-client-documents", { cache: "no-store" });
      if (!response.ok) return;
      const documents = await response.json();
      renderClientDocumentLinks(clientPriceLists, documents["price-list"], "primary");
      renderClientDocumentLinks(clientOffers, documents.offers, "offers-button");
      clientPriceListsGroup.hidden = documents["price-list"].length === 0;
      clientOffersGroup.hidden = documents.offers.length === 0;
    } catch {
      clientPriceListsGroup.hidden = true;
      clientOffersGroup.hidden = true;
    }
  }
  async function loadProducePrices() {
    if (!clientProducePricesGroup) return;
    try {
      const response = await request("/api/public-produce-prices", { cache: "no-store" });
      const data = response.ok ? await response.json() : null;
      clientProducePricesGroup.hidden = data?.available !== true;
    } catch { clientProducePricesGroup.hidden = true; }
  }
}

function renderClientDocumentLinks(container, documents, className) {
  container.innerHTML = "";
  const isPublishedPoster = document => /^Ofertas San Cayetano \d{4}-\d{2}-\d{2}\.pdf$/i.test(document.name);
  const multiplePosters = documents.filter(isPublishedPoster).length > 1;
  let posterNumber = 0;
  documents.forEach(document => {
    const label = isPublishedPoster(document)
      ? "Ver ofertas" + (multiplePosters ? " " + ++posterNumber : "")
      : document.name;
    const link = documentNode("a", `${className} button-link`, label);
    link.href = `/api/public-client-documents/${document.id || document.type}`;
    link.target = "_blank";
    link.rel = "noopener";
    container.append(link);
  });
}

function documentNode(tag, className, text) {
  const element = window.document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const LOCALITIES_BY_DISTRICT = {
  "Tigre": [
    "Benavidez",
    "Dique Lujan",
    "Don Torcuato",
    "El Talar",
    "General Pacheco",
    "Nordelta",
    "Ricardo Rojas",
    "Rincon de Milberg",
    "Tigre",
    "Troncos del Talar"
  ],
  "San Fernando": [
    "San Fernando",
    "Victoria",
    "Virreyes",
    "Islas del Delta del Parana"
  ],
  "San Isidro": [
    "Acassuso",
    "Beccar",
    "Boulogne Sur Mer",
    "Martinez",
    "San Isidro",
    "Villa Adelina"
  ],
  "Vicente Lopez": [
    "Carapachay",
    "Florida",
    "Florida Oeste",
    "La Lucila",
    "Munro",
    "Olivos",
    "Vicente Lopez",
    "Villa Adelina",
    "Villa Martelli"
  ],
  "San Martin": [
    "Barrio Parque General San Martin",
    "Billinghurst",
    "Ciudad Jardin El Libertador",
    "Jose Leon Suarez",
    "Loma Hermosa",
    "San Andres",
    "San Martin",
    "Villa Ballester",
    "Villa Libertad",
    "Villa Lynch",
    "Villa Maipu"
  ]
};

function todayDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function addDays(dateText, days) {
  const date = new Date(`${dateText}T12:00:00`);
  date.setDate(date.getDate() + days);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function isSunday(dateText) {
  return new Date(`${dateText}T12:00:00`).getDay() === 0;
}

function nextWorkingDate(dateText) {
  return isSunday(dateText) ? addDays(dateText, 1) : dateText;
}

function isFriday(dateText) {
  return new Date(`${dateText}T12:00:00`).getDay() === 5;
}

function nextFriday(dateText, includeDate = true) {
  let candidate = includeDate ? dateText : addDays(dateText, 1);
  while (!isFriday(candidate)) candidate = addDays(candidate, 1);
  return candidate;
}

function isCabaDelivery() {
  return deliveryType.value === "DELIVERY_CABA";
}

function localDatePolicy() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(now).filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  const selectedType = deliveryType.value === "RETIRO" ? "RETIRO" : "DELIVERY";
  const cabaDelivery = isCabaDelivery();
  const isSaturday = new Date(`${today}T12:00:00Z`).getUTCDay() === 6;
  const cutoffHour = today === "2026-12-30" ? 8 : selectedType === "DELIVERY" ? 10 : today >= "2027-01-02" ? 11 : isSaturday ? 8 : 10;
  const afterCutoff = Number(parts.hour) >= cutoffHour;
  const regularMinDate = nextWorkingDate(afterCutoff ? addDays(today, 1) : today);
  const minDate = cabaDelivery ? nextFriday(today, !(isFriday(today) && afterCutoff)) : regularMinDate;
  return { today, maxDate: addDays(today, 5), afterCutoff, cutoffHour, deliveryType: selectedType, deliveryZone: cabaDelivery ? "CABA_VIERNES" : "REGULAR", minDate };
}

function applyDatePolicy(policy, forceValue = false) {
  orderDatePolicy = policy;
  policy.maxDate = policy.maxDate || addDays(policy.today, 5);
  policy.minDate = policy.deliveryZone === "CABA_VIERNES" ? nextFriday(policy.minDate) : nextWorkingDate(policy.minDate);
  prepDate.min = policy.minDate;
  prepDate.max = policy.maxDate;
  dateHint.textContent = policy.minDate > policy.maxDate
    ? "No hay fechas disponibles para esta modalidad dentro de los proximos 5 dias."
    : `Podes agendar hasta ${policy.maxDate} (5 dias corridos desde hoy).`;
  if (policy.minDate > policy.maxDate) prepDate.value = "";
  else if (forceValue || !prepDate.value || prepDate.value < policy.minDate || isSunday(prepDate.value)) prepDate.value = policy.minDate;
  validatePrepDate();
  cutoffNotice.hidden = !policy.afterCutoff;
  if (policy.afterCutoff) {
    const method = policy.deliveryZone === "CABA_VIERNES" ? "delivery CABA" : policy.deliveryType === "DELIVERY" ? "delivery" : "retiro por el local";
    cutoffText.textContent = `Los pedidos con ${method} para hoy cerraron a las ${policy.cutoffHour}:00. Podes agendar hasta ${policy.maxDate} (5 dias corridos desde hoy).`;
  }
}

function validatePrepDate() {
  const noDates = orderDatePolicy && orderDatePolicy.minDate > orderDatePolicy.maxDate;
  const outsideRange = orderDatePolicy && prepDate.value && (prepDate.value < orderDatePolicy.minDate || prepDate.value > orderDatePolicy.maxDate);
  const sundaySelected = prepDate.value && isSunday(prepDate.value);
  const unavailable = (orderDatePolicy?.unavailableDates || []).find(item => item.date === prepDate.value);
  const unavailableMessage = unavailable
    ? `${unavailable.type === "CLOSED" ? "El local estara cerrado" : unavailable.type === "NO_PICKUP" ? "No tomaremos pedidos para retiro por el local" : "No tendremos delivery"} ese dia${unavailable.note ? `: ${unavailable.note}` : "."}`
    : "";
  const invalidCabaDay = isCabaDelivery() && prepDate.value && !isFriday(prepDate.value);
  const validityMessage = noDates
    ? "No hay fechas disponibles para esta modalidad dentro de los proximos 5 dias."
    : outsideRange
    ? `Elegi una fecha habilitada hasta ${orderDatePolicy.maxDate} (5 dias corridos desde hoy).`
    : invalidCabaDay
    ? "El delivery CABA se realiza únicamente los viernes."
    : sundaySelected
      ? "Los domingos no se toman pedidos."
      : unavailableMessage;
  prepDate.setCustomValidity(validityMessage);
  return !noDates && !outsideRange && !invalidCabaDay && !sundaySelected && !unavailable;
}

async function refreshDatePolicy(forceValue = false) {
  let policy = localDatePolicy();
  try {
    const response = await (window.ClientRequest?.fetch || fetch)(`/api/public-order-policy?deliveryType=${encodeURIComponent(deliveryType.value)}&deliveryZone=${isCabaDelivery() ? "CABA_VIERNES" : "REGULAR"}`, { cache: "no-store" });
    if (response.ok) policy = await response.json();
  } catch {
    // El servidor vuelve a validar la fecha al enviar el pedido.
  }
  applyDatePolicy(policy, forceValue);
  return policy;
}

function setMessage(text, isError = false) {
  message.textContent = text;
  message.style.color = isError ? "#b83232" : "#0f6b5f";
  if (text) successBox.hidden = true;
}

function fulfillmentSchedule(selectedDeliveryType, deliveryZone) {
  const today = localDatePolicy().today;
  if (today === "2026-12-30" && deliveryZone !== "CABA_VIERNES") {
    const hours = selectedDeliveryType === "DELIVERY"
      ? "Horario de entrega para delivery: de 11:00 a 15:00 hs."
      : "Horario de retiro: de 6:00 a 13:00 hs.";
    return `${hours} Solo hoy, 30/12/2026, los pedidos para el mismo día cierran a las 8:00 hs (hora de Buenos Aires).`;
  }
  return deliveryZone === "CABA_VIERNES"
    ? "Entrega CABA el viernes. Envío gratis desde $50.000; pedidos menores abonan $15.000."
    : selectedDeliveryType === "DELIVERY"
      ? "Horario de entrega para delivery: de 11:00 a 15:00 hs. De lunes a sábados, pedidos para el mismo día hasta las 10:00 hs."
    : today >= "2027-01-02"
      ? "Horario de retiro: de 6:00 a 13:00 hs. De lunes a sábados, pedidos para retirar ese día hasta las 11:00 hs."
      : "Horario de retiro: de 6:00 a 13:00 hs. De lunes a viernes, pedidos para retirar ese día hasta las 10:00 hs. Los sábados, hasta las 8:00 hs. A partir del 2/1/2027, de lunes a sábados hasta las 11:00 hs.";
}

function showSuccess(orderNumber, selectedDeliveryType, deliveryZone, addressValidation) {
  const schedule = fulfillmentSchedule(selectedDeliveryType, deliveryZone);
  message.textContent = "";
  successBox.hidden = false;
  successBox.innerHTML = `
    <strong>Pedido enviado con exito</strong>
    <span>Tu pedido quedo cargado como provisorio con el numero #${orderNumber}.</span>
    <span>El local lo va a confirmar por WhatsApp.</span>
    <span>${schedule}</span>
  `;
  if (addressValidation?.status === "review") {
    const warning = document.createElement("strong");
    warning.textContent = "Dirección pendiente de revisión. El local debe comprobar el domicilio y la zona de entrega antes de confirmar el pedido.";
    successBox.append(warning);
  }
  successBox.scrollIntoView({ behavior: "smooth", block: "center" });
}

function updateAddressRequirement() {
  const regularDelivery = deliveryType.value === "DELIVERY";
  const cabaDelivery = isCabaDelivery();
  fulfillmentNoticeText.textContent = cabaDelivery
    ? "Delivery CABA los viernes. Pedidos hasta las 10:00 hs."
    : fulfillmentSchedule(deliveryType.value, "REGULAR");
  addressSection.hidden = !regularDelivery;
  cabaAddressSection.hidden = !cabaDelivery;
  address.required = regularDelivery;
  district.required = regularDelivery;
  locality.required = regularDelivery;
  cabaNeighborhood.required = cabaDelivery;
  cabaStreet.required = cabaDelivery;
  cabaStreetNumber.required = cabaDelivery;
  address.placeholder = regularDelivery ? "Direccion obligatoria para delivery" : "Direccion si es delivery";
}

async function updateCabaStreetOptions() {
  cabaStreet.disabled = true;
  cabaStreet.innerHTML = '<option value="">Cargando calles...</option>';
  if (!cabaNeighborhood.value) {
    cabaStreet.innerHTML = '<option value="">Primero seleccioná el barrio</option>';
    return;
  }
  try {
    const response = await (window.ClientRequest?.fetch || fetch)(`/api/caba-delivery-streets?neighborhood=${encodeURIComponent(cabaNeighborhood.value)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudieron cargar las calles.");
    cabaStreet.innerHTML = '<option value="">Seleccionar calle</option>';
    data.streets.forEach(name => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      cabaStreet.append(option);
    });
    cabaStreet.disabled = false;
  } catch (error) {
    cabaStreet.innerHTML = '<option value="">No se pudieron cargar las calles</option>';
    setMessage(error.message, true);
  }
}

function updateDeliveryTypeVisibility() {
  const contactComplete = customer.value.trim() !== "" && phone.value.trim() !== "";
  deliveryTypeSection.hidden = !contactComplete;
  if (!contactComplete) deliveryType.value = "RETIRO";
  updateAddressRequirement();
}

function updateLocalityOptions() {
  const selectedDistrict = district.value;
  const localities = LOCALITIES_BY_DISTRICT[selectedDistrict] || [];
  const currentLocality = locality.value;
  locality.innerHTML = '<option value="">Seleccionar localidad</option>';
  localities.forEach(name => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    locality.append(option);
  });
  locality.value = localities.includes(currentLocality) ? currentLocality : "";
}

let sendingOrder = false;
async function sendOrder(event) {
  event.preventDefault();
  if (sendingOrder) return;
  let cartPayload = {};
  try { if (window.RetailCartUI) cartPayload = window.RetailCartUI.payload(); }
  catch (error) { setMessage(error.message, true); return; }
  const policy = await refreshDatePolicy();
  if (policy.minDate <= policy.maxDate && prepDate.value < policy.minDate) {
    applyDatePolicy(policy, true);
    setMessage(`Esa fecha ya no esta disponible. Podes agendar hasta ${policy.maxDate}.`, true);
    return;
  }
  if (!validatePrepDate()) {
    setMessage(prepDate.validationMessage, true);
    prepDate.reportValidity();
    return;
  }
  if (window.ProduceReminder) {
    const hasProduce = Array.isArray(cartPayload.cart) && cartPayload.cart.some(line => typeof line.productId === 'string' && line.productId.startsWith('produce:'));
    let proceed = true;
    try { proceed = await window.ProduceReminder.beforeSend({ hasProduce, isWritten: !Array.isArray(cartPayload.cart) }); }
    catch { /* A promotional notice must not prevent a valid order. */ }
    if (!proceed) return;
  }
  setMessage(deliveryType.value === "DELIVERY" ? "Verificando dirección y partido, y enviando pedido..." : "Enviando pedido...");
  successBox.hidden = true;

  const deliveryZone = isCabaDelivery() ? "CABA_VIERNES" : "REGULAR";
  const addressText = deliveryZone === "CABA_VIERNES"
    ? [cabaStreet.value, cabaStreetNumber.value, cabaAddressExtra.value.trim(), cabaNeighborhood.value, "CABA"].filter(Boolean).join(" - ")
    : [address.value.trim(), locality.value.trim(), district.value.trim()].filter(Boolean).join(" - ");

  const payload = {
    customer: document.querySelector("#clientCustomer").value,
    phone: document.querySelector("#clientPhone").value,
    sellerCode: document.querySelector("#clientSellerCode").value.trim(),
    address: addressText,
    streetAddress: address.value.trim(),
    district: district.value,
    locality: locality.value,
    saleType: publicSaleType,
    deliveryType: deliveryType.value === "RETIRO" ? "RETIRO" : "DELIVERY",
    deliveryZone,
    cabaNeighborhood: cabaNeighborhood.value,
    cabaStreet: cabaStreet.value,
    cabaStreetNumber: cabaStreetNumber.value,
    cabaAddressExtra: cabaAddressExtra.value,
    payment: document.querySelector("#clientPayment").value,
    prepDate: prepDate.value,
    scheduledTime: "",
    detail: document.querySelector("#clientDetail").value,
    notes: document.querySelector("#clientNotes").value,
    ...cartPayload
  };

  try {
    if (sendingOrder) return;
    sendingOrder = true;
    document.querySelector("#clientSubmitButton").disabled = true;
    const response = await (window.ClientRequest?.fetch || fetch)("/api/public-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : {};
    if (!response.ok) { if (response.status === 409) window.RetailCartUI?.changed(); throw new Error(data.error || "No se pudo enviar el pedido."); }
    form.reset();
    window.RetailCartUI?.reset();
    window.ProduceReminder?.reset();
    await refreshDatePolicy(true);
    updateLocalityOptions();
    updateDeliveryTypeVisibility();
    showSuccess(data.number, payload.deliveryType, payload.deliveryZone, data.addressValidation);
    if (data.retailCart) window.RetailCartUI?.receipt(data.retailCart, payload.notes);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    sendingOrder = false;
    document.querySelector("#clientSubmitButton").disabled = false;
  }
}

deliveryType.addEventListener("change", async () => {
  updateAddressRequirement();
  await refreshDatePolicy(true);
});
prepDate.addEventListener("change", () => {
  if (!validatePrepDate()) setMessage(prepDate.validationMessage, true);
  else setMessage("");
});
customer.addEventListener("input", updateDeliveryTypeVisibility);
phone.addEventListener("input", updateDeliveryTypeVisibility);
district.addEventListener("change", updateLocalityOptions);
cabaNeighborhood.addEventListener("change", updateCabaStreetOptions);
form.addEventListener("submit", sendOrder);
updateLocalityOptions();
updateDeliveryTypeVisibility();
applyOrderAudience();
const initialClientLoad = Promise.allSettled([refreshDatePolicy(true), loadClientDocuments()]);
window.SanCayetanoLoading?.wait(initialClientLoad);
setInterval(() => refreshDatePolicy(), 60000);
