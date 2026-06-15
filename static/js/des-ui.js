/**
 * DES Simulator - UI Controller
 */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('des-form');
  const inputField = document.getElementById('input-data');
  const keyField = document.getElementById('input-key');
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const btnProcess = document.getElementById('btn-process');
  const btnReset = document.getElementById('btn-reset');
  const btnRoundTrip = document.getElementById('btn-roundtrip');
  const errorBox = document.getElementById('error-box');

  const resultSection = document.getElementById('result-section');
  const outputBinary = document.getElementById('output-binary');
  const outputHex = document.getElementById('output-hex');
  const keyScheduleContainer = document.getElementById('key-schedule');
  const processContainer = document.getElementById('process-steps');
  const roundTripResult = document.getElementById('roundtrip-result');

  btnProcess.addEventListener('click', () => processDES());
  btnReset.addEventListener('click', () => resetAll());
  btnRoundTrip.addEventListener('click', () => runRoundTrip());

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    processDES();
  });

  function getMode() {
    return document.querySelector('input[name="mode"]:checked').value;
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.add('visible');
  }

  function hideError() {
    errorBox.classList.remove('visible');
    errorBox.textContent = '';
  }

  function formatBits(str, groupSize) {
    const groups = [];
    for (let i = 0; i < str.length; i += groupSize) {
      groups.push(str.substr(i, groupSize));
    }
    return groups.join(' ');
  }

  function createBitDisplay(bits, className) {
    const span = document.createElement('span');
    span.className = 'bit-string ' + (className || '');
    span.textContent = formatBits(bits, 8);
    return span;
  }

  function renderKeySchedule(keySchedule) {
    keyScheduleContainer.innerHTML = '';

    keySchedule.forEach(step => {
      const card = document.createElement('div');
      card.className = 'step-card';

      if (step.step === 'PC-1') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row"><label>Input (64 bit):</label>${formatBits(step.input, 8)}</div>
          <div class="data-row"><label>Output (56 bit):</label>${formatBits(step.output, 7)}</div>
        `;
      } else if (step.step === 'Split C0/D0') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row"><label>C0 (28 bit):</label>${formatBits(step.C, 4)}</div>
          <div class="data-row"><label>D0 (28 bit):</label>${formatBits(step.D, 4)}</div>
        `;
      } else if (step.step === 'Key Schedule Rounds') {
        card.innerHTML = `<h4>${step.description}</h4>`;
        const table = document.createElement('table');
        table.className = 'schedule-table';
        table.innerHTML = `
          <thead>
            <tr>
              <th>Round</th>
              <th>LS</th>
              <th>Ci (28 bit)</th>
              <th>Di (28 bit)</th>
              <th>Subkey Ki (48 bit)</th>
            </tr>
          </thead>
          <tbody></tbody>
        `;
        const tbody = table.querySelector('tbody');
        step.rounds.forEach(r => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td>K${r.round}</td>
            <td>« ${r.shift}</td>
            <td class="mono">${formatBits(r.C, 4)}</td>
            <td class="mono">${formatBits(r.D, 4)}</td>
            <td class="mono">${formatBits(r.subkey, 6)}</td>
          `;
          tbody.appendChild(tr);
        });
        card.appendChild(table);
      }

      keyScheduleContainer.appendChild(card);
    });
  }

  function renderSboxTable(lookups) {
    const table = document.createElement('table');
    table.className = 'sbox-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>S-Box</th>
          <th>Input (6 bit)</th>
          <th>Baris</th>
          <th>Kolom</th>
          <th>Output (desimal)</th>
          <th>Output (4 bit)</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    lookups.forEach(l => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>S${l.sbox}</td>
        <td class="mono">${l.input.match(/.{1,2}/g).join(' ')}</td>
        <td>${l.row}</td>
        <td>${l.col}</td>
        <td>${l.outputDecimal}</td>
        <td class="mono">${l.output}</td>
      `;
      tbody.appendChild(tr);
    });
    return table;
  }

  function renderProcessSteps(steps) {
    processContainer.innerHTML = '';

    steps.forEach(step => {
      const card = document.createElement('div');
      card.className = 'step-card';

      if (step.step === 'IP') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row"><label>Input:</label>${formatBits(step.input, 8)}</div>
          <div class="data-row"><label>Output:</label>${formatBits(step.output, 8)}</div>
        `;
      } else if (step.step === 'Split L0/R0') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row"><label>L0 (32 bit):</label>${formatBits(step.L, 4)}</div>
          <div class="data-row"><label>R0 (32 bit):</label>${formatBits(step.R, 4)}</div>
        `;
      } else if (step.step === '16 Feistel Rounds') {
        card.innerHTML = `<h4>${step.description}</h4>`;

        step.rounds.forEach(r => {
          const roundCard = document.createElement('details');
          roundCard.className = 'round-detail';
          roundCard.open = r.round <= 2;

          roundCard.innerHTML = `
            <summary>Round ${r.round} — Subkey K${r.subkeyIndex}</summary>
            <div class="round-body">
              <div class="data-row"><label>L${r.round - 1}:</label>${formatBits(r.L_in, 4)}</div>
              <div class="data-row"><label>R${r.round - 1}:</label>${formatBits(r.R_in, 4)}</div>
              <div class="data-row"><label>Subkey K${r.subkeyIndex}:</label>${formatBits(r.subkey, 6)}</div>
              <h5>Ekspansi E (32 → 48 bit)</h5>
              <div class="data-row mono">${formatBits(r.expanded, 6)}</div>
              <h5>XOR dengan Subkey</h5>
              <div class="data-row mono">${formatBits(r.xored, 6)}</div>
              <h5>S-Box Lookup (8 × 6 bit → 4 bit)</h5>
              <div class="data-row"><label>Output S-Box (32 bit):</label>${formatBits(r.sboxOutput, 4)}</div>
              <h5>Permutasi P</h5>
              <div class="data-row mono">${formatBits(r.pOutput, 4)}</div>
              <h5>Swap Feistel</h5>
              <div class="data-row"><label>L${r.round} = R${r.round - 1}:</label>${formatBits(r.L_out, 4)}</div>
              <div class="data-row"><label>R${r.round} = L${r.round - 1} ⊕ f(...):</label>${formatBits(r.R_out, 4)}</div>
              <p class="swap-note">${r.swapNote}</p>
            </div>
          `;

          const sboxContainer = document.createElement('div');
          sboxContainer.className = 'sbox-container';
          sboxContainer.appendChild(renderSboxTable(r.sboxLookups));
          roundCard.querySelector('.round-body').insertBefore(
            sboxContainer,
            roundCard.querySelector('.round-body').children[6]
          );

          card.appendChild(roundCard);
        });
      } else if (step.step === 'Pre-Swap' || step.step === 'Final Swap') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row mono">${formatBits(step.output, 8)}</div>
        `;
      } else if (step.step === 'IP⁻¹') {
        card.innerHTML = `
          <h4>${step.step} — ${step.description}</h4>
          <div class="data-row"><label>Input:</label>${formatBits(step.input, 8)}</div>
          <div class="data-row highlight"><label>Output Akhir:</label>${formatBits(step.output, 8)}</div>
        `;
      }

      processContainer.appendChild(card);
    });
  }

  function processDES() {
    hideError();
    roundTripResult.innerHTML = '';

    try {
      const result = DesEngine.run(
        inputField.value,
        keyField.value,
        getMode()
      );

      resultSection.classList.add('visible');
      outputBinary.textContent = formatBits(result.outputBinary, 8);
      outputHex.textContent = result.outputHex;

      renderKeySchedule(result.keySchedule);
      renderProcessSteps(result.process);

      resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError(err.message);
    }
  }

  function runRoundTrip() {
    hideError();

    try {
      const test = DesEngine.roundTripTest(inputField.value, keyField.value);

      resultSection.classList.add('visible');
      renderKeySchedule(test.encrypted.keySchedule);
      renderProcessSteps(test.encrypted.process);

      outputBinary.textContent = formatBits(test.encrypted.outputBinary, 8);
      outputHex.textContent = test.encrypted.outputHex;

      const statusClass = test.success ? 'success' : 'fail';
      roundTripResult.innerHTML = `
        <div class="roundtrip-box ${statusClass}">
          <h4>Round-Trip Test ${test.success ? '✓ BERHASIL' : '✗ GAGAL'}</h4>
          <div class="data-row"><label>Plaintext asli:</label> ${test.original}</div>
          <div class="data-row"><label>Ciphertext:</label> ${test.encrypted.outputHex}</div>
          <div class="data-row"><label>Dekripsi ulang:</label> ${test.recovered}</div>
          <p>${test.success
            ? 'Dekripsi ciphertext menghasilkan plaintext asli — algoritma DES valid.'
            : 'Hasil dekripsi tidak cocok dengan plaintext asli.'}</p>
        </div>
      `;

      resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError(err.message);
    }
  }

  function resetAll() {
    inputField.value = '';
    keyField.value = '';
    document.getElementById('mode-encrypt').checked = true;
    hideError();
    resultSection.classList.remove('visible');
    keyScheduleContainer.innerHTML = '';
    processContainer.innerHTML = '';
    roundTripResult.innerHTML = '';
    outputBinary.textContent = '—';
    outputHex.textContent = '—';
  }

  inputField.value = '0123456789ABCDEF';
  keyField.value = '133457799BBCDFF1';
});
