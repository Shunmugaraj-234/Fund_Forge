export interface DocumentAnalysisResult {
  verified: boolean;
  score: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  flags: string[];
}

export class DocumentVerificationEngine {
  /**
   * Scans a document structure and metadata for inconsistency or potential forgery.
   * In a production system, this could invoke OCR, metadata parsing libraries, or government verification APIs.
   */
  static analyzeDocument(
    docName: string,
    fileUrl: string,
    fileType: string,
    startupContext?: {
      name: string;
      foundingYear: number;
      registrationNumber: string;
    }
  ): DocumentAnalysisResult {
    const flags: string[] = [];
    let score = 100;

    // 1. File Type Integrity
    const allowedTypes = ['pdf', 'docx', 'png', 'jpg', 'jpeg'];
    const ext = fileType.toLowerCase().replace('.', '');
    if (!allowedTypes.includes(ext)) {
      flags.push(`Unsupported file type extension: '${ext}'`);
      score -= 30;
    }

    // 2. Scan Document Name & Keywords
    const lowerName = docName.toLowerCase();
    const isRegistrationCertificate = lowerName.includes('reg') || lowerName.includes('cert') || lowerName.includes('incorporation') || lowerName.includes('license');
    
    // Simulate metadata check
    const mockMetadata = this.getMockMetadata(fileUrl, ext);

    if (isRegistrationCertificate && startupContext) {
      // Check if registration number matches in mock document text
      if (mockMetadata.extractedText && startupContext.registrationNumber) {
        const hasRegNum = mockMetadata.extractedText.includes(startupContext.registrationNumber);
        if (!hasRegNum) {
          flags.push("Registration number in document metadata does not match profile registration number");
          score -= 25;
        }
      }

      // Check if startup name matches
      if (mockMetadata.author && startupContext.name) {
        const companyNameTerms = startupContext.name.toLowerCase().split(' ');
        const authorMatch = companyNameTerms.some(term => term.length > 2 && mockMetadata.author.toLowerCase().includes(term));
        if (!authorMatch && mockMetadata.author !== 'Unknown') {
          flags.push(`Document author metadata '${mockMetadata.author}' does not match company name terms`);
          score -= 10;
        }
      }
    }

    // 3. Metadata Inconsistencies (e.g. Created date prior to founding date)
    if (startupContext && mockMetadata.creationDate) {
      const docYear = new Date(mockMetadata.creationDate).getFullYear();
      if (docYear < startupContext.foundingYear) {
        flags.push(`Document creation year (${docYear}) is prior to company founding year (${startupContext.foundingYear})`);
        score -= 20;
      }
    }

    // 4. Verification of Signature Block
    if (isRegistrationCertificate && !mockMetadata.hasDigitalSignature) {
      flags.push("Digital signature verification failed or document lacks structural stamp");
      score -= 15;
    }

    // Check for blacklisted document signatures (simulated)
    if (mockMetadata.md5Hash === 'e99a18c428cb38d5f260853678922e03') {
      flags.push("Document matches signature of a known blacklisted template (forgery sample)");
      score = 10;
    }

    // Determine confidence and overall status
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'HIGH';
    if (score < 50) {
      confidence = 'LOW';
    } else if (score < 80) {
      confidence = 'MEDIUM';
    }

    return {
      verified: score >= 70 && flags.length === 0,
      score,
      confidence,
      flags
    };
  }

  /**
   * Helper that acts as a metadata extractor (mocked for file URLs).
   */
  private static getMockMetadata(fileUrl: string, ext: string) {
    // We return deterministic mock metadata based on the file url hashing
    let sum = 0;
    for (let i = 0; i < fileUrl.length; i++) {
      sum += fileUrl.charCodeAt(i);
    }

    const isSuspicious = sum % 7 === 0;
    const isBlacklisted = sum % 13 === 0;

    return {
      author: isSuspicious ? "DocuTemplates Inc" : "State Department of Licensing",
      creationDate: isSuspicious ? "2019-01-10T12:00:00Z" : "2024-05-15T09:30:00Z",
      hasDigitalSignature: !isSuspicious,
      md5Hash: isBlacklisted ? 'e99a18c428cb38d5f260853678922e03' : `hash_${sum}_sig`,
      extractedText: isSuspicious ? "Registration Form 101 placeholder text" : `Incorporation License Certificate Num: REG-${sum}`
    };
  }
}
