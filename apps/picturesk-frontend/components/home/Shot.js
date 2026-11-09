import Image from 'next/image';

export default function Shot({ src, alt, sizes, priority = false, className = '', ratio = '1 / 1' }) {
  return (
    <figure className={`pk-shot${className ? ` ${className}` : ''}`} style={{ aspectRatio: ratio }}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} />
    </figure>
  );
}
