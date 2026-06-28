document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  
  const ratioRadios = document.querySelectorAll('input[name="ratio"]');
  const customRatioInputs = document.getElementById('customRatioInputs');
  const customWidthInput = document.getElementById('customWidth');
  const customHeightInput = document.getElementById('customHeight');
  
  const sizeSelector = document.getElementById('sizeSelector');
  const customSizeInputs = document.getElementById('customSizeInputs');
  const customTargetWidthInput = document.getElementById('customTargetWidth');
  
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const colorPickerContainer = document.getElementById('colorPickerContainer');
  const bgColorInput = document.getElementById('bgColor');
  const bgColorHexInput = document.getElementById('bgColorHex');
  const presetColorBtns = document.querySelectorAll('.preset-color-btn');
  
  const sectionFiles = document.getElementById('sectionFiles');
  const fileCountSpan = document.getElementById('fileCount');
  const filesList = document.getElementById('filesList');
  const btnClearAll = document.getElementById('btnClearAll');
  
  const sectionActions = document.getElementById('sectionActions');
  const statusIndicator = document.getElementById('statusIndicator');
  const statusMessage = document.getElementById('statusMessage');
  const btnConvertAll = document.getElementById('btnConvertAll');
  const btnDownloadAll = document.getElementById('btnDownloadAll');

  // --- App State ---
  let uploadedFiles = [];
  let isProcessing = false;
  let fileIdCounter = 0;
  let currentQueueId = 0;

  // --- Initialize Event Listeners ---
  
  // Drag and Drop
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleFiles(fileInput.files);
      fileInput.value = ''; // Reset input
    }
  });

  // Ratio option changes
  ratioRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'custom') {
        customRatioInputs.style.display = 'block';
      } else {
        customRatioInputs.style.display = 'none';
      }
      triggerReprocessAll();
    });
  });

  // Custom Ratio input updates
  customWidthInput.addEventListener('input', debounce(triggerReprocessAll, 400));
  customHeightInput.addEventListener('input', debounce(triggerReprocessAll, 400));

  // Size Selector changes
  sizeSelector.addEventListener('change', (e) => {
    if (e.target.value === 'custom') {
      customSizeInputs.style.display = 'block';
    } else {
      customSizeInputs.style.display = 'none';
    }
    triggerReprocessAll();
  });

  customTargetWidthInput.addEventListener('input', debounce(triggerReprocessAll, 400));

  // Mode option changes (Padding / Crop)
  modeRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'padding') {
        colorPickerContainer.style.display = 'flex';
      } else {
        colorPickerContainer.style.display = 'none';
      }
      triggerReprocessAll();
    });
  });

  // Color Picker & Hex Code sync
  bgColorInput.addEventListener('input', (e) => {
    const color = e.target.value;
    bgColorHexInput.value = color.toUpperCase();
    updatePresetColorSelection(color);
    triggerReprocessAll();
  });

  bgColorHexInput.addEventListener('input', (e) => {
    let hex = e.target.value;
    if (!hex.startsWith('#')) {
      hex = '#' + hex;
    }
    if (/^#[0-9A-F]{6}$/i.test(hex)) {
      bgColorInput.value = hex;
      updatePresetColorSelection(hex);
      triggerReprocessAll();
    }
  });

  // Preset Colors
  presetColorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const color = btn.getAttribute('data-color');
      bgColorInput.value = color;
      bgColorHexInput.value = color.toUpperCase();
      updatePresetColorSelection(color);
      triggerReprocessAll();
    });
  });

  // Action Buttons
  btnClearAll.addEventListener('click', clearAll);
  btnConvertAll.addEventListener('click', processQueue);
  btnDownloadAll.addEventListener('click', downloadAllZip);

  // --- Helper Functions ---

  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  function updatePresetColorSelection(color) {
    presetColorBtns.forEach(btn => {
      if (btn.getAttribute('data-color').toLowerCase() === color.toLowerCase()) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  // --- File Handlers ---

  function handleFiles(files) {
    const allowedExtensions = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tiff'];
    const imageFiles = Array.from(files).filter(file => {
      if (file.type && file.type.startsWith('image/')) return true;
      const ext = file.name.split('.').pop().toLowerCase();
      return allowedExtensions.includes(ext);
    });
    
    if (imageFiles.length === 0) {
      alert('올바른 이미지 파일(PNG, JPG, JPEG, WEBP, GIF)을 선택해주세요.');
      return;
    }

    sectionFiles.style.display = 'block';
    sectionActions.style.display = 'block';

    imageFiles.forEach(file => {
      const fileId = fileIdCounter++;
      const fileObj = {
        id: fileId,
        file: file,
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: 'pending',
        processedBlob: null
      };

      uploadedFiles.push(fileObj);
      renderFileItem(fileObj);
    });

    updateFileCount();
    
    // Set status to pending manual action
    statusIndicator.className = 'status-indicator-dot';
    statusMessage.textContent = '변환 대기 중...';
    btnConvertAll.disabled = false;
    btnDownloadAll.disabled = true;
  }

  function renderFileItem(fileObj) {
    const itemHtml = `
      <div class="file-item" id="file-${fileObj.id}">
        <div class="file-thumbnail-container">
          <img src="${fileObj.previewUrl}" class="file-thumbnail" alt="${fileObj.name} thumbnail">
        </div>
        <div class="file-details">
          <div class="file-meta-row">
            <span class="file-name" title="${fileObj.name}">${fileObj.name}</span>
            <span class="file-size">${formatBytes(fileObj.size)}</span>
          </div>
          <div class="file-progress-container">
            <div class="file-progress-wrapper">
              <div class="file-progress-bar" id="progress-bar-${fileObj.id}"></div>
            </div>
            <span class="file-progress-percent" id="progress-percent-${fileObj.id}">0%</span>
          </div>
        </div>
        <div class="file-action">
          <button type="button" class="btn btn-primary btn-sm" id="btn-action-${fileObj.id}">
            변환
          </button>
        </div>
      </div>
    `;
    filesList.insertAdjacentHTML('beforeend', itemHtml);

    const actionBtn = document.getElementById(`btn-action-${fileObj.id}`);
    actionBtn.addEventListener('click', () => {
      if (fileObj.status === 'pending') {
        processSingleFile(fileObj);
      } else if (fileObj.status === 'completed') {
        triggerIndividualDownload(fileObj);
      }
    });
  }

  function updateFileCount() {
    fileCountSpan.textContent = uploadedFiles.length;
  }

  function clearAll() {
    uploadedFiles.forEach(fileObj => {
      if (fileObj.previewUrl) URL.revokeObjectURL(fileObj.previewUrl);
      if (fileObj.processedBlob) URL.revokeObjectURL(fileObj.processedBlob);
    });

    uploadedFiles = [];
    filesList.innerHTML = '';
    sectionFiles.style.display = 'none';
    sectionActions.style.display = 'none';
    btnConvertAll.disabled = true;
    btnDownloadAll.disabled = true;
    updateFileCount();
  }

  function triggerIndividualDownload(fileObj) {
    const url = URL.createObjectURL(fileObj.processedBlob);
    const a = document.createElement('a');
    a.href = url;
    const ext = fileObj.name.split('.').pop() || 'png';
    const baseName = fileObj.name.substring(0, fileObj.name.lastIndexOf('.')) || fileObj.name;
    a.download = `${baseName}_resized.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function triggerReprocessAll() {
    if (uploadedFiles.length === 0) return;
    
    currentQueueId++; // Aborts active queue execution
    isProcessing = false; // Reset processing flag
    
    uploadedFiles.forEach(fileObj => {
      fileObj.progress = 0;
      fileObj.status = 'pending';
      if (fileObj.processedBlob) {
        URL.revokeObjectURL(fileObj.processedBlob);
        fileObj.processedBlob = null;
      }

      // Reset DOM elements
      const fileRow = document.getElementById(`file-${fileObj.id}`);
      if (fileRow) fileRow.classList.remove('completed');
      
      const progressBar = document.getElementById(`progress-bar-${fileObj.id}`);
      if (progressBar) progressBar.style.width = '0%';
      
      const progressPercent = document.getElementById(`progress-percent-${fileObj.id}`);
      if (progressPercent) {
        progressPercent.textContent = '0%';
        progressPercent.style.color = '';
      }

      const actionBtn = document.getElementById(`btn-action-${fileObj.id}`);
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = '변환';
        actionBtn.className = 'btn btn-primary btn-sm';
      }
    });

    btnConvertAll.disabled = false;
    btnDownloadAll.disabled = true;
    statusIndicator.className = 'status-indicator-dot';
    statusMessage.textContent = '변환 대기 중...';
  }

  // --- Processing Queue ---

  async function processSingleFile(fileObj) {
    if (fileObj.status !== 'pending') return;
    
    fileObj.status = 'processing';
    
    const actionBtn = document.getElementById(`btn-action-${fileObj.id}`);
    if (actionBtn) {
      actionBtn.disabled = true;
      actionBtn.textContent = '변환 중';
      actionBtn.className = 'btn btn-secondary btn-sm';
    }
    
    statusIndicator.className = 'status-indicator-dot active';
    
    const currentRatio = getTargetRatio();
    const targetWidth = getTargetWidth();
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const paddingColor = bgColorInput.value;
    
    await simulateProgress(fileObj.id, 800);
    
    try {
      const processedBlob = await resizeImageCanvas(
        fileObj.file,
        currentRatio.w,
        currentRatio.h,
        mode,
        paddingColor,
        targetWidth
      );
      
      fileObj.processedBlob = processedBlob;
      fileObj.progress = 100;
      fileObj.status = 'completed';
      
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = '다운로드';
        actionBtn.className = 'btn btn-success btn-sm';
      }
      
      const fileRow = document.getElementById(`file-${fileObj.id}`);
      if (fileRow) fileRow.classList.add('completed');
      
      const progressBar = document.getElementById(`progress-bar-${fileObj.id}`);
      if (progressBar) progressBar.style.width = '100%';
      
      const progressPercent = document.getElementById(`progress-percent-${fileObj.id}`);
      if (progressPercent) {
        progressPercent.textContent = '100%';
        progressPercent.style.color = 'var(--success)';
      }
      
    } catch (error) {
      console.error(`Error processing file ${fileObj.name}:`, error);
      fileObj.status = 'error';
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = '실패';
        actionBtn.className = 'btn btn-secondary btn-sm';
      }
      markFileErrorUI(fileObj);
    }
    
    checkAllFilesCompletion();
  }

  async function processQueue() {
    if (isProcessing) return;
    isProcessing = true;
    
    btnConvertAll.disabled = true;
    
    statusIndicator.className = 'status-indicator-dot active';
    statusMessage.textContent = '이미지 편집 진행 중...';

    const queueId = currentQueueId;

    for (let i = 0; i < uploadedFiles.length; i++) {
      if (queueId !== currentQueueId) {
        isProcessing = false;
        return;
      }
      
      const fileObj = uploadedFiles[i];
      if (fileObj.status === 'pending') {
        await processSingleFile(fileObj);
      }
    }
    
    isProcessing = false;
    btnConvertAll.disabled = false;
    checkAllFilesCompletion();
  }

  function getTargetRatio() {
    const selected = document.querySelector('input[name="ratio"]:checked').value;
    if (selected === 'custom') {
      const w = parseInt(customWidthInput.value, 10) || 16;
      const h = parseInt(customHeightInput.value, 10) || 9;
      return { w, h };
    } else {
      const parts = selected.split(':');
      return {
        w: parseInt(parts[0], 10),
        h: parseInt(parts[1], 10)
      };
    }
  }

  function getTargetWidth() {
    const val = sizeSelector.value;
    if (val === 'original') {
      return 'original';
    } else if (val === 'custom') {
      return parseInt(customTargetWidthInput.value, 10) || 1080;
    } else {
      return parseInt(val, 10);
    }
  }

  function simulateProgress(fileId, durationMs) {
    return new Promise((resolve) => {
      const progressBar = document.getElementById(`progress-bar-${fileId}`);
      const progressPercent = document.getElementById(`progress-percent-${fileId}`);
      const startTime = performance.now();

      function update(now) {
        const elapsed = now - startTime;
        const pct = Math.min(Math.floor((elapsed / durationMs) * 95), 95);

        if (progressBar && progressPercent) {
          progressBar.style.width = `${pct}%`;
          progressPercent.textContent = `${pct}%`;
        }

        if (elapsed < durationMs) {
          requestAnimationFrame(update);
        } else {
          resolve();
        }
      }
      requestAnimationFrame(update);
    });
  }

  function markFileErrorUI(fileObj) {
    const progressBar = document.getElementById(`progress-bar-${fileObj.id}`);
    if (progressBar) {
      progressBar.style.backgroundColor = '#ef4444';
      progressBar.style.width = '100%';
    }
    
    const progressPercent = document.getElementById(`progress-percent-${fileObj.id}`);
    if (progressPercent) {
      progressPercent.textContent = '실패';
      progressPercent.style.color = '#ef4444';
    }
  }

  function checkAllFilesCompletion() {
    const total = uploadedFiles.length;
    const completed = uploadedFiles.filter(f => f.status === 'completed').length;
    const errors = uploadedFiles.filter(f => f.status === 'error').length;
    const pending = uploadedFiles.filter(f => f.status === 'pending').length;

    if (total === 0) return;

    if (pending > 0) {
      btnConvertAll.disabled = false;
    } else {
      btnConvertAll.disabled = true;
    }

    if (completed + errors === total) {
      if (completed > 0) {
        btnDownloadAll.disabled = false;
      }
      
      statusIndicator.className = 'status-indicator-dot success';
      if (errors > 0) {
        statusMessage.textContent = `작업 완료 (성공: ${completed}개, 실패: ${errors}개)`;
      } else {
        statusMessage.textContent = `모든 작업 완료 (${completed}개 이미지)`;
      }
    } else {
      statusIndicator.className = 'status-indicator-dot active';
      statusMessage.textContent = `변환 진행 중... (${completed}/${total} 완료)`;
    }
  }

  // --- HTML5 Canvas Image Resizer Core ---

  function resizeImageCanvas(file, targetRatioW, targetRatioH, mode, paddingColor, targetWidth) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = function(e) {
        const img = new Image();
        
        img.onload = function() {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          const W_img = img.width;
          const H_img = img.height;
          
          const R_canvas = targetRatioW / targetRatioH;
          const R_img = W_img / H_img;
          
          let W_c, H_c;
          
          if (targetWidth === 'original') {
            // Keep original max resolution logic
            if (mode === 'padding') {
              if (R_img > R_canvas) {
                W_c = W_img;
                H_c = W_img / R_canvas;
              } else {
                H_c = H_img;
                W_c = H_img * R_canvas;
              }
            } else {
              if (R_img > R_canvas) {
                H_c = H_img;
                W_c = H_img * R_canvas;
              } else {
                W_c = W_img;
                H_c = W_img / R_canvas;
              }
            }
          } else {
            // Target Width specified
            W_c = targetWidth;
            H_c = targetWidth / R_canvas;
          }
          
          canvas.width = Math.round(W_c);
          canvas.height = Math.round(H_c);
          
          if (mode === 'padding') {
            // Aspect Fit
            // Scale image to fit inside canvas
            const scale = Math.min(canvas.width / W_img, canvas.height / H_img);
            const wScaled = W_img * scale;
            const hScaled = H_img * scale;
            
            ctx.fillStyle = paddingColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            const x = (canvas.width - wScaled) / 2;
            const y = (canvas.height - hScaled) / 2;
            ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(wScaled), Math.round(hScaled));
            
          } else {
            // Aspect Fill / Crop
            // Scale image to cover canvas
            const scale = Math.max(canvas.width / W_img, canvas.height / H_img);
            const wScaled = W_img * scale;
            const hScaled = H_img * scale;
            
            const x = (canvas.width - wScaled) / 2;
            const y = (canvas.height - hScaled) / 2;
            
            ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(wScaled), Math.round(hScaled));
          }
          
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Canvas export failed'));
            }
          }, file.type || 'image/jpeg', 0.95);
        };
        
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = e.target.result;
      };
      
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });
  }

  // --- JSZip Multi-Download Handler ---

  async function downloadAllZip() {
    const completedFiles = uploadedFiles.filter(f => f.status === 'completed' && f.processedBlob);
    
    if (completedFiles.length === 0) return;

    btnDownloadAll.disabled = true;
    statusIndicator.className = 'status-indicator-dot active';
    statusMessage.textContent = 'ZIP 압축파일 생성 중...';

    try {
      const zip = new JSZip();
      
      completedFiles.forEach(fileObj => {
        const ext = fileObj.name.split('.').pop() || 'png';
        const baseName = fileObj.name.substring(0, fileObj.name.lastIndexOf('.')) || fileObj.name;
        const zipFileName = `${baseName}_resized.${ext}`;
        zip.file(zipFileName, fileObj.processedBlob);
      });

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'smart_resized_images.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      
      statusIndicator.className = 'status-indicator-dot success';
      statusMessage.textContent = '다운로드 완료!';
    } catch (error) {
      console.error('ZIP compilation error:', error);
      alert('압축 파일 생성 도중 오류가 발생했습니다.');
      statusMessage.textContent = '압축 다운로드 실패';
    } finally {
      btnDownloadAll.disabled = false;
    }
  }
});
