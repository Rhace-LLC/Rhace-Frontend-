import { toast } from 'react-toastify';
import { ImagePlus, Trash2 } from 'lucide-react';
import { CLOUDINARY_CONFIGURED, uploadImageToCloudinary } from '@/lib/cloudinary';

const buttonClass =
  'flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold focus-within:ring-2 focus-within:ring-slate-900';

interface Props {
  url: string | undefined;
  uploading: boolean;
  onUploadingChange: (uploading: boolean) => void;
  onChange: (url: string | null) => void;
}

/** The one photo guests see on an amenity or experience card. Optional. */
const ServicePhotoField = ({ url, uploading, onUploadingChange, onChange }: Props) => {
  const upload = async (file: File) => {
    onUploadingChange(true);
    try {
      onChange(await uploadImageToCloudinary(file));
    } catch {
      toast.error('Could not upload the photo.');
    } finally {
      onUploadingChange(false);
    }
  };

  return (
    <div>
      <p className="mb-1 block text-xs font-medium text-slate-500">Photo (optional)</p>
      <div className="flex items-center gap-3">
        {url && <img src={url} alt="" className="size-20 rounded-xl object-cover" />}
        {CLOUDINARY_CONFIGURED ? (
          <label className={buttonClass}>
            <ImagePlus className="size-4" />
            {uploading ? 'Uploading…' : url ? 'Replace photo' : 'Upload photo'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                // Cleared so picking the same file again still fires.
                e.target.value = '';
                if (file) void upload(file);
              }}
            />
          </label>
        ) : (
          <p className="text-xs text-slate-500">Photo upload is not set up on this server.</p>
        )}
        {url && !uploading && (
          <button type="button" onClick={() => onChange(null)} className={buttonClass}>
            <Trash2 className="size-4" /> Remove
          </button>
        )}
      </div>
    </div>
  );
};

export default ServicePhotoField;
