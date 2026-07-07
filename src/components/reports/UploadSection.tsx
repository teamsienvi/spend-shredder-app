import { useRef, useState } from 'react';
import { CloudUpload, Info, FileText, X, AlertCircle } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import styles from './UploadSection.module.css';

interface UploadSectionProps {
  strFile: File | null;
  setStrFile: (f: File | null) => void;
  bulkFile: File | null;
  setBulkFile: (f: File | null) => void;
  advertisedProductFile: File | null;
  setAdvertisedProductFile: (f: File | null) => void;
  placementFile: File | null;
  setPlacementFile: (f: File | null) => void;
  businessFile: File | null;
  setBusinessFile: (f: File | null) => void;
  cogsFile: File | null;
  setCogsFile: (f: File | null) => void;
  isBeginner?: boolean;
  externalKeywordsFile?: File | null;
  setExternalKeywordsFile?: (f: File | null) => void;
  children?: React.ReactNode;
}

const validateFile = async (file: File, expectedHeaders: string[]): Promise<boolean> => {
  if (expectedHeaders.includes('*')) return true;

  if (file.name.toLowerCase().endsWith('.xlsx')) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'array' });
          
          // Scan ALL sheets for expected headers (Amazon XLSX files are multi-tab)
          for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            const sliced = json.slice(0, 15);
            const textToSearch = JSON.stringify(sliced).toLowerCase();
            const isValid = expectedHeaders.some(expected => textToSearch.includes(expected.toLowerCase()));
            if (isValid) {
              resolve(true);
              return;
            }
          }
          resolve(false);
        } catch (error) {
          resolve(false);
        }
      };
      reader.onerror = () => resolve(false);
      reader.readAsArrayBuffer(file);
    });
  }

  return new Promise((resolve) => {
    Papa.parse(file, {
      preview: 15, // Amazon reports often have metadata in the first few rows, so we check the first 15
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          resolve(false);
          return;
        }
        
        // Stringify the first 15 rows to easily search for expected header text
        const textToSearch = JSON.stringify(results.data).toLowerCase();
        
        // Check if ALL of the expected headers (or at least core ones) exist
        // Actually, some expected headers might be alternatives (e.g., 'Customer Search Term' OR 'Search Term').
        // For simplicity, we'll check if at least ONE of the expected unique identifying headers is present.
        const isValid = expectedHeaders.some(expected => textToSearch.includes(expected.toLowerCase()));
        resolve(isValid);
      },
      error: () => resolve(false)
    });
  });
};

const Dropzone = ({
  title,
  desc,
  file,
  setFile,
  isRequired,
  guideText,
  expectedHeaders,
  accept = ".xlsx,.csv,.txt"
}: {
  title: string;
  desc: string;
  file: File | null;
  setFile: (f: File | null) => void;
  isRequired: boolean;
  guideText: string;
  expectedHeaders: string[];
  accept?: string;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileSelect = async (selectedFile: File) => {
    setIsChecking(true);
    setErrorMsg(null);
    const isValid = await validateFile(selectedFile, expectedHeaders);
    setIsChecking(false);

    if (isValid) {
      setFile(selectedFile);
    } else {
      setErrorMsg(`The file "${selectedFile.name}" is missing expected headers. Did you upload the correct report? Expected: ${expectedHeaders.join(', ')}`);
    }
  };

  return (
    <div className={styles.uploadCard}>
      <div className={styles.header}>
        <h3 className={styles.title}>{title}</h3>
        {guideText && (
          <div className={styles.tooltipContainer}>
            <AlertCircle size={14} className={styles.infoIcon} />
            <div className={styles.tooltip}>{guideText}</div>
          </div>
        )}
        {isRequired ? (
          <span className={styles.badgeRequired}>Required</span>
        ) : (
          <span className={styles.badgeOptional}>Optional</span>
        )}
      </div>
      <p className={styles.desc}>{desc}</p>

      {file ? (
        <div className={styles.fileSelected}>
          <FileText size={24} className={styles.fileIcon} />
          <div className={styles.fileDetails}>
            <div className={styles.fileName}>{file.name}</div>
            <div className={styles.fileSize}>{(file.size / 1024).toFixed(1)} KB</div>
          </div>
          <button className={styles.removeBtn} onClick={() => setFile(null)}>
            <X size={16} />
          </button>
        </div>
      ) : (
        <div 
          className={`${styles.dropzone} ${errorMsg ? styles.dropzoneError : isRequired ? styles.dropzonePrimary : styles.dropzoneSecondary} ${isChecking ? styles.checking : ''}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleFileSelect(e.dataTransfer.files[0]);
            }
          }}
        >
          {isChecking ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: 'var(--color-text-secondary-light)' }}>
              <div className="animate-spin" style={{ width: '28px', height: '28px', border: '3px solid #cbd5e1', borderTopColor: 'var(--color-accent-primary)', borderRadius: '50%' }} />
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Verifying file format...</span>
            </div>
          ) : (
            <>
              <CloudUpload size={28} className={isRequired ? styles.uploadIconPrimary : styles.uploadIconSecondary} />
              <div className={styles.dropText}>
                Drag and drop your file here or
              </div>
              <input 
                type="file" 
                accept={accept} 
                ref={inputRef} 
                style={{ display: 'none' }} 
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) handleFileSelect(e.target.files[0]);
                }} 
              />
              <button 
                className={isRequired ? `btn-primary ${styles.uploadBtn}` : styles.uploadBtnSecondary}
                onClick={() => inputRef.current?.click()}
              >
                Upload File
              </button>
            </>
          )}
        </div>
      )}

      {errorMsg && (
        <div className={styles.errorBanner}>
          <AlertCircle size={20} className={styles.errorIcon} />
          <p className={styles.errorText}>{errorMsg}</p>
        </div>
      )}
    </div>
  );
};

export default function UploadSection({
  strFile, setStrFile,
  bulkFile, setBulkFile,
  advertisedProductFile, setAdvertisedProductFile,
  placementFile, setPlacementFile,
  businessFile, setBusinessFile,
  cogsFile, setCogsFile,
  isBeginner = false,
  externalKeywordsFile = null,
  setExternalKeywordsFile = () => {},
  children
}: UploadSectionProps) {

  return (
    <div className={styles.container}>
      
      {/* Step 1: Required Inputs */}
      <div className={styles.tierSection}>
        <div className={styles.tierHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
            <h2 className={styles.tierTitle}>Step 1: {isBeginner ? "Required Campaign blueprint" : "Required Inputs"}</h2>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-accent-primary)', backgroundColor: 'rgba(255, 62, 0, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>Start Here</span>
          </div>
          <p className={styles.tierDesc}>{isBeginner ? "Upload your campaign structure file." : "These files are required to generate your SpendShredder Action Pack."}</p>
        </div>
        <div className={styles.tierGrid}>
          {isBeginner ? (
            <>
              <Dropzone
                title="Bulk Operations File (Bulk Sheet)"
                desc="Provides the campaign blueprints."
                file={bulkFile}
                setFile={setBulkFile}
                isRequired={true}
                guideText="Export: Seller Central -> Campaign Manager -> Bulk Operations -> Create spreadsheet for download"
                expectedHeaders={['Product For', 'Entity', 'Operation']}
              />
              <Dropzone
                title="External Search Term Report / Keyword List"
                desc="External terms/keywords (Optional)."
                file={externalKeywordsFile}
                setFile={setExternalKeywordsFile}
                isRequired={false}
                guideText="Upload an XLSX, CSV, or TXT containing search terms or target keywords"
                expectedHeaders={['*']}
              />
            </>
          ) : (
            <>
              <Dropzone
                title="Sponsored Products Search Term Report"
                desc="Identifies exact terms wasting spend."
                file={strFile}
                setFile={setStrFile}
                isRequired={true}
                guideText="Export: Seller Central -> Reports -> Advertising Reports -> Create Report -> Sponsored Products -> Search term"
                expectedHeaders={['Customer Search Term', 'Search Term']}
              />
              <Dropzone
                title="Bulk Operations File (Bulk Sheet)"
                desc="Provides the exact campaign blueprint."
                file={bulkFile}
                setFile={setBulkFile}
                isRequired={true}
                guideText="Export: Seller Central -> Campaign Manager -> Bulk Operations -> Create spreadsheet for download"
                expectedHeaders={['Product For', 'Entity', 'Operation']}
              />
            </>
          )}
        </div>
      </div>

      {!isBeginner && (
        <>
          {/* Step 2: Optional Enhancements */}
          <div className={styles.tierSection}>
            <div className={styles.tierHeader}>
              <h2 className={styles.tierTitle}>Step 2: Optional Enhancements</h2>
              <p className={styles.tierDesc}>Add these files to unlock deeper insights and more optimizations.</p>
            </div>
            <div className={styles.tierGrid}>
              <Dropzone
                title="Advertised Product Report"
                desc="Breaks down performance by ASIN to pause bleeding products."
                file={advertisedProductFile}
                setFile={setAdvertisedProductFile}
                isRequired={false}
                guideText="Export: Seller Central -> Reports -> Advertising Reports -> Create Report -> Sponsored Products -> Advertised product"
                expectedHeaders={['Advertised ASIN']}
              />
              <Dropzone
                title="Placement Report"
                desc="Calculates Bid Modifiers for Top of Search vs Rest of Search."
                file={placementFile}
                setFile={setPlacementFile}
                isRequired={false}
                guideText="Export: Seller Central -> Reports -> Advertising Reports -> Create Report -> Sponsored Products -> Placement"
                expectedHeaders={['Placement', 'Top of Search']}
              />
            </div>
          </div>

          {/* Step 3: Advanced Context */}
          <div className={styles.tierSection}>
            <div className={styles.tierHeader}>
              <h2 className={styles.tierTitle}>Step 3: Advanced Context <span style={{fontWeight: 'normal', color: 'var(--color-text-secondary-light)'}}>(Optional)</span></h2>
              <p className={styles.tierDesc}>Seller-side data for ultimate profitability context.</p>
            </div>
            <div className={styles.tierGrid}>
              <Dropzone
                title="Business Report (Sales & Traffic by ASIN)"
                desc="Adds revenue and traffic context to maximize profit impact."
                file={businessFile}
                setFile={setBusinessFile}
                isRequired={false}
                guideText="Export: Seller Central -> Reports -> Business Reports -> Detail Page Sales and Traffic by Child Item"
                expectedHeaders={['(Parent) ASIN', 'Sessions', 'Page Views']}
              />
              <Dropzone
                title="COGS / Margin Input"
                desc="Used to calculate the true profitability of keywords & ASINs."
                file={cogsFile}
                setFile={setCogsFile}
                isRequired={false}
                guideText="Upload an XLSX or CSV with 2 columns: ASIN and COGS"
                expectedHeaders={['ASIN']}
              />
            </div>
          </div>
        </>
      )}

      {children && (
        <div className={styles.tierSection}>
          {children}
        </div>
      )}

    </div>
  );
}
