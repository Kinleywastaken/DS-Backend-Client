-- CreateIndex
CREATE INDEX "idx_document_hash" ON "Document"("hash");

-- CreateIndex
CREATE INDEX "idx_document_initialhash" ON "Document"("initialHash");

-- CreateIndex
CREATE INDEX "idx_rec_documentId" ON "DocumentRecipient"("documentId");

-- CreateIndex
CREATE INDEX "idx_rec_doc_order" ON "DocumentRecipient"("documentId", "order");

-- CreateIndex
CREATE INDEX "idx_rec_recipient_document" ON "DocumentRecipient"("recipientId", "documentId");

-- CreateIndex
CREATE INDEX "idx_rec_holderDid" ON "DocumentRecipient"("holderDid");
