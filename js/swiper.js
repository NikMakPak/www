document.addEventListener("DOMContentLoaded", function () {
  const swiper = new Swiper(".residenceSwiper", {
    slidesPerView: 1,
    spaceBetween: 24,
    loop: true,
    speed: 600,
    grabCursor: true,
    loopAdditionalSlides: 1,
    watchSlidesProgress: true,

    navigation: {
      nextEl: ".swiper-button-next",
      prevEl: ".swiper-button-prev",
    },

    breakpoints: {
      640: {
        slidesPerView: 2,
        spaceBetween: 20,
      },
      1024: {
        slidesPerView: 3,
        spaceBetween: 24,
      },
    },

    on: {
      init: function () {
        updateSlideVisibility(this);
      },
      slideChange: function () {
        updateSlideVisibility(this);
      },
      resize: function () {
        updateSlideVisibility(this);
      },
    },
  });

  function updateSlideVisibility(swiper) {
    const slides = swiper.slides;
    slides.forEach((slide, index) => {
      const isVisible =
        index === swiper.activeIndex ||
        index === swiper.activeIndex + 1 ||
        index === swiper.activeIndex + 2 ||
        (swiper.loop &&
          (index === swiper.activeIndex - 1 ||
            index === swiper.activeIndex - 2));

      if (isVisible) {
        slide.style.opacity = "1";
        slide.style.transform = "scale(1)";
      } else {
        slide.style.opacity = "0";
        slide.style.transform = "scale(0.95)";
      }
    });
  }

  // Touch/Mouse drag support
  let isDown = false;
  let startX;
  let scrollLeft;
  const slider = document.querySelector(".swiper");

  slider.addEventListener("mousedown", (e) => {
    isDown = true;
    startX = e.pageX - slider.offsetLeft;
    scrollLeft = slider.scrollLeft;
  });

  slider.addEventListener("mouseleave", () => {
    isDown = false;
  });

  slider.addEventListener("mouseup", () => {
    isDown = false;
  });

  slider.addEventListener("mousemove", (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - slider.offsetLeft;
    const walk = (x - startX) * 2;
    slider.scrollLeft = scrollLeft - walk;
  });
});
