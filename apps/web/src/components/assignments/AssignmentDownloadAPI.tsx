"use client";

import { tx } from "@/platform/i18n/tx";
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface AssignmentDownloadAPIProps {
  assignmentId: string;
  fileName?: string;
  fileUrl?: string;
  disabled?: boolean;
  className?: string;
}

export default function AssignmentDownloadAPI({
  assignmentId,
  fileName,
  fileUrl,
  disabled = false,
  className = ""
}: AssignmentDownloadAPIProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (!fileUrl) {
      toast.error(tx("screens.common.aucunFichierDisponiblePourLeTelechargement"));
      return;
    }

    setIsDownloading(true);
    
    try {
      // Use our API download endpoint
      const downloadUrl = `/api/v1/files/download?url=${encodeURIComponent(fileUrl)}&assignmentId=${assignmentId}`;
      
      console.log('Using API download endpoint:', downloadUrl);
      
      // Create a temporary link and trigger download
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName || 'devoir.pdf';
      link.target = '_blank';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success(tx("screens.components.assignments.assignmentDownloadAPI.telechargementDemarre"));
    } catch (error) {
      console.error('Download error:', error);
      toast.error(tx("screens.common.erreurLorsDuTelechargementDuFichier"));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleDownload}
      disabled={disabled || isDownloading || !fileUrl}
      className={className}
    >
      {isDownloading ? (
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
      ) : (
        <Download className="w-4 h-4 mr-2" />
      )}
      {isDownloading ? tx("screens.common.telechargement") : tx("screens.components.assignments.assignmentDownloadAPI.telechargerApi")}
    </Button>
  );
}
