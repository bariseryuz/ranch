import './Experience.css';

const experienceVideo = `${import.meta.env.BASE_URL}film/briggs-brothers-ranch.mp4`;
const experiencePoster = `${import.meta.env.BASE_URL}film/briggs-brothers-ranch.jpg`;

const Experience = () => {
  return (
    <section id="experience" className="experience-section">
      <div className="container">
        <div className="experience-grid">
          
          {/* Left Side: Editorial Text */}
          <div className="experience-text">
            <span className="section-label">The Ranch Experience</span>
            <h2 className="experience-title">A Refined Escape into Nature</h2>
            <p className="experience-description">
              Briggs Brothers Ranch is a private estate designed for those seeking a 
              refined escape. Whether hosting an executive retreat, luxury wedding, 
              or private celebration, the ranch offers a setting where hospitality, 
              adventure, and elevated dining come together.
            </p>
            
            <ul className="experience-list">
              <li><span>—</span> Private ranch buyouts</li>
              <li><span>—</span> Chef-driven dining experiences</li>
              <li><span>—</span> Outdoor adventures</li>
              <li><span>—</span> Fireside gatherings</li>
              <li><span>—</span> Luxury accommodations</li>
            </ul>
          </div>

          {/* Right Side: video + flat offset wine panel behind (layered frame) */}
          <div className="experience-image-container">
            <div className="experience-media-stack">
              <div className="experience-frame-accent" aria-hidden="true" />
              <div className="experience-image-inner">
                <video
                  className="experience-video"
                  src={experienceVideo}
                  poster={experiencePoster}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="Briggs Brothers Ranch film"
                />
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default Experience;