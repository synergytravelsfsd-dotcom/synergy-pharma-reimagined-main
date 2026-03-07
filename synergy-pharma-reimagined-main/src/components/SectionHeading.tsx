interface SectionHeadingProps {
  subtitle?: string;
  title: string;
  description?: string;
  centered?: boolean;
  light?: boolean;
}

const SectionHeading = ({ subtitle, title, description, centered = true, light = false }: SectionHeadingProps) => (
  <div className={`max-w-2xl ${centered ? "mx-auto text-center" : ""} mb-14`}>
    {subtitle && (
      <span className={`inline-block text-xs font-bold uppercase tracking-[0.25em] mb-3 ${light ? "text-accent" : "text-secondary"}`}>
        ● {subtitle}
      </span>
    )}
    <h2 className={`font-display text-3xl md:text-4xl lg:text-[2.5rem] mb-4 leading-tight ${light ? "text-primary-foreground" : "text-foreground"}`}>
      {title}
    </h2>
    {description && (
      <p className={`text-base leading-relaxed ${light ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
        {description}
      </p>
    )}
  </div>
);

export default SectionHeading;
