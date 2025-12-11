import { useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Share2, Printer } from "lucide-react";

/**
 * Report Export Page
 * Export detailed reports in various formats
 * Portal 3: Reports & Analytics
 */
export default function ReportExport() {
  const { reportId } = useParams();
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel' | 'json'>('pdf');
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Simulate export
      setTimeout(() => {
        // In production, this would call an actual export API
        alert(`Exporting report as ${exportFormat.toUpperCase()}...`);
        setIsExporting(false);
      }, 1000);
    } catch (error) {
      alert('Export failed');
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Export Report</h1>
        <p className="text-gray-500">Report ID: {reportId}</p>
      </div>

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle>Select Export Format</CardTitle>
          <CardDescription>Choose how you want to download the report</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                id: 'pdf',
                title: 'PDF',
                description: 'Professional formatted document',
                icon: '📄'
              },
              {
                id: 'excel',
                title: 'Excel',
                description: 'Spreadsheet with detailed data',
                icon: '📊'
              },
              {
                id: 'json',
                title: 'JSON',
                description: 'Raw data in JSON format',
                icon: '{}' 
              }
            ].map((format) => (
              <div
                key={format.id}
                onClick={() => setExportFormat(format.id as any)}
                className={`p-4 border rounded-lg cursor-pointer transition ${
                  exportFormat === format.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-2xl mb-2">{format.icon}</div>
                <h3 className="font-semibold">{format.title}</h3>
                <p className="text-sm text-gray-600">{format.description}</p>
              </div>
            ))}
          </div>

          <Button 
            onClick={handleExport}
            disabled={isExporting}
            className="w-full"
          >
            <Download className="w-4 h-4 mr-2" />
            {isExporting ? 'Exporting...' : 'Export Report'}
          </Button>
        </CardContent>
      </Card>

      {/* Share Options */}
      <Card>
        <CardHeader>
          <CardTitle>Share Report</CardTitle>
          <CardDescription>Send report to others</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full">
            <Share2 className="w-4 h-4 mr-2" />
            Share via Email
          </Button>
          <Button variant="outline" className="w-full">
            <Share2 className="w-4 h-4 mr-2" />
            Share via Link
          </Button>
          <Button variant="outline" className="w-full">
            <Printer className="w-4 h-4 mr-2" />
            Print Report
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
