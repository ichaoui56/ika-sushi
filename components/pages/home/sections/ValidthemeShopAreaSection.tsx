"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "../../../i18n/LocaleProvider";
import { translate } from "../../../i18n/translations";
import { ProductCard } from "../../../store/ProductCard";
import type { CatalogCategory, CatalogProduct } from "../../../store/products";
import { formatProductPrice, getProductDescription, getProductName } from "../../../store/product-locale";
import { toLocalImageUrl } from "../../../../lib/image-url";
import { localizeCategoryName, normalizeCategoryTranslations } from "../../../../features/categories/translations";

export default function ValidthemeShopAreaSection({
  products,
  categories,
}: {
  products: CatalogProduct[];
  categories: readonly CatalogCategory[];
}) {
  const { locale } = useLocale();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const activeCategoryRef = useRef<string>(categories[0]?.id ?? "");
  const manualCategoryNavigationRef = useRef(false);
  const manualCategoryNavigationTimerRef = useRef<number | null>(null);
  const syncActiveCategoryRef = useRef<() => void>(() => {});
  const categoryNavRef = useRef<HTMLElement>(null);
  const searchDialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase(locale);
  const searchResults = normalizedQuery
    ? products
        .filter((product) => {
          const productName = getProductName(product, locale);
          const productDescription = getProductDescription(product, locale);
          const categoryNames = product.categories
            .map((categoryId) => categories.find((category) => category.id === categoryId))
            .filter((category) => category !== undefined)
            .flatMap((category) => [
              category.name,
              localizeCategoryName(category, locale),
              ...Object.values(normalizeCategoryTranslations(category.translations).name ?? {}),
            ]);
          const searchableText = [
            product.name,
            productName,
            product.description,
            productDescription,
            product.tags.join(" "),
            ...categoryNames,
          ]
            .join(" ")
            .toLocaleLowerCase(locale);
          return searchableText.includes(normalizedQuery);
        })
        .slice(0, 8)
    : [];

  const setActiveCategory = (categoryId: string) => {
    if (activeCategoryRef.current === categoryId) return;
    activeCategoryRef.current = categoryId;

    const nav = categoryNavRef.current;
    if (!nav) return;

    const tabs = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[data-category-id]"));
    const activeTab = tabs.find((tab) => tab.dataset.categoryId === categoryId);
    tabs.forEach((tab) => {
      const isActive = tab.dataset.categoryId === categoryId;
      tab.classList.toggle("is-active", isActive);
      if (isActive) {
        tab.setAttribute("aria-current", "location");
      } else {
        tab.removeAttribute("aria-current");
      }
    });

    if (!activeTab) return;
    const left = activeTab.offsetLeft - (nav.clientWidth - activeTab.offsetWidth) / 2;
    nav.scrollTo({
      left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  const finishManualCategoryNavigation = () => {
    manualCategoryNavigationRef.current = false;
    if (manualCategoryNavigationTimerRef.current !== null) {
      window.clearTimeout(manualCategoryNavigationTimerRef.current);
      manualCategoryNavigationTimerRef.current = null;
    }
    syncActiveCategoryRef.current();
  };

  const beginManualCategoryNavigation = (categoryId: string) => {
    manualCategoryNavigationRef.current = true;
    if (manualCategoryNavigationTimerRef.current !== null) {
      window.clearTimeout(manualCategoryNavigationTimerRef.current);
    }
    manualCategoryNavigationTimerRef.current = window.setTimeout(finishManualCategoryNavigation, 250);
    setActiveCategory(categoryId);
  };

  const navigateToProduct = (product: CatalogProduct) => {
    const category = categories.find((item) => product.categories.includes(item.id));
    if (!category) return;

    const targetId = `Ika-menu-product-${category.id}-${product.id}`;
    const target = document.getElementById(targetId);
    if (!target) return;

    setSearchOpen(false);
    setSearchQuery("");
    beginManualCategoryNavigation(category.id);
    window.history.pushState(null, "", `#${targetId}`);
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  useEffect(() => {
    const dialog = searchDialogRef.current;
    if (!dialog) return;

    if (searchOpen && !dialog.open) {
      dialog.showModal();
      searchInputRef.current?.focus({ preventScroll: true });
    } else if (!searchOpen && dialog.open) {
      dialog.close();
    }
  }, [searchOpen]);

  useEffect(() => {
    let observer: IntersectionObserver | null = null;
    let frame: number | null = null;

    const updateActiveCategory = () => {
      if (manualCategoryNavigationRef.current) return;

      const viewportHeight = window.innerHeight;
      const bandTop = viewportHeight * 0.35;
      const bandBottom = viewportHeight * 0.65;
      const bandCenter = (bandTop + bandBottom) / 2;
      let mostVisible: { categoryId: string; overlap: number; centerDistance: number } | null = null;

      for (const category of categories) {
        const section = document.getElementById(`Ika-menu-${category.id}`);
        if (!section) continue;

        const rect = section.getBoundingClientRect();
        const overlap = Math.max(0, Math.min(rect.bottom, bandBottom) - Math.max(rect.top, bandTop));
        if (overlap === 0) continue;

        const sectionCenter = (rect.top + rect.bottom) / 2;
        const centerDistance = Math.abs(sectionCenter - bandCenter);
        if (!mostVisible || overlap > mostVisible.overlap || (overlap === mostVisible.overlap && centerDistance < mostVisible.centerDistance)) {
          mostVisible = { categoryId: category.id, overlap, centerDistance };
        }
      }

      if (mostVisible) setActiveCategory(mostVisible.categoryId);
    };

    syncActiveCategoryRef.current = updateActiveCategory;

    const observeSections = () => {
      observer?.disconnect();

      const viewportHeight = window.innerHeight;
      const bandTop = Math.round(viewportHeight * 0.35);
      const bandBottom = Math.round(viewportHeight * 0.65);
      observer = new IntersectionObserver(() => {
        updateActiveCategory();
      }, {
        rootMargin: `-${bandTop}px 0px -${viewportHeight - bandBottom}px 0px`,
        threshold: 0,
      });

      categories.forEach((category) => {
        const section = document.getElementById(`Ika-menu-${category.id}`);
        if (section) observer?.observe(section);
      });
    };

    const scheduleActiveUpdate = () => {
      if (manualCategoryNavigationRef.current || frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        updateActiveCategory();
      });
    };

    const resumeAfterManualScroll = () => {
      if (!manualCategoryNavigationRef.current) return;
      if (manualCategoryNavigationTimerRef.current !== null) {
        window.clearTimeout(manualCategoryNavigationTimerRef.current);
      }
      manualCategoryNavigationTimerRef.current = window.setTimeout(finishManualCategoryNavigation, 180);
    };

    const handleScroll = () => {
      if (manualCategoryNavigationRef.current) {
        resumeAfterManualScroll();
      } else {
        scheduleActiveUpdate();
      }
    };

    const handleScrollEnd = () => {
      if (manualCategoryNavigationRef.current) finishManualCategoryNavigation();
    };

    observeSections();
    scheduleActiveUpdate();
    window.addEventListener("resize", () => {
      observeSections();
      scheduleActiveUpdate();
    });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("scrollend", handleScrollEnd);

    return () => {
      observer?.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scrollend", handleScrollEnd);
      if (manualCategoryNavigationTimerRef.current !== null) {
        window.clearTimeout(manualCategoryNavigationTimerRef.current);
        manualCategoryNavigationTimerRef.current = null;
      }
      manualCategoryNavigationRef.current = false;
      syncActiveCategoryRef.current = () => {};
    };
  }, [categories]);

  return (
    <section className="validtheme-shop-area default-padding text-center Ika-full-menu">
      <div className="shape-seperate">
        <img src="/assets/img/shape/14.png" alt="" />
        <img src="/assets/img/shape/15.png" alt="" />
      </div>
      <div className="container">
        <div className="Ika-full-menu-heading">
          <span className="Ika-full-menu-kicker">{translate("THE COMPLETE SELECTION", locale)}</span>
          <h2 id="Ika-full-menu-title">{translate("Explore the full menu", locale)}</h2>
          <p>{translate("Every dish on our menu, organized by category. Choose a section to browse.", locale)}</p>
        </div>
        <p dir="ltr" className="Ika-menu-category-hint" aria-label={translate("Drag left or right to see more categories", locale)}>
          <i className="fas fa-chevron-left Ika-menu-hint-left" aria-hidden="true" />
          <span>{translate("Drag left or right to see more categories", locale)}</span>
          <i className="fas fa-chevron-right Ika-menu-hint-right" aria-hidden="true" />
        </p>
        <div className="Ika-menu-controls">
          <button
            className="Ika-menu-search-launcher"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={searchOpen}
            aria-controls="Ika-menu-search-dialog"
            onClick={() => {
              setSearchQuery("");
              setSearchOpen(true);
            }}
          >
            <i className="fas fa-search" aria-hidden="true" />
            <span>{translate("Search by dish or ingredient...", locale)}</span>
            <i className="fas fa-arrow-right Ika-menu-search-launcher-arrow" aria-hidden="true" />
          </button>
          <dialog
            ref={searchDialogRef}
            className="Ika-menu-search-dialog"
            id="Ika-menu-search-dialog"
            aria-labelledby="Ika-menu-search-title"
            onCancel={(event) => {
              event.preventDefault();
              closeSearch();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeSearch();
              }
            }}
            onClose={() => setSearchOpen(false)}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeSearch();
            }}
          >
            <div className="Ika-menu-search-dialog-panel">
              <header className="Ika-menu-search-dialog-header">
                <div>
                  <span>{translate("THE COMPLETE SELECTION", locale)}</span>
                  <h3 id="Ika-menu-search-title">{translate("Search menu products", locale)}</h3>
                </div>
                <button className="Ika-menu-search-dialog-close Ika-icon-outline" type="button" aria-label={translate("Close", locale)} onClick={closeSearch}>
                  <i className="fas fa-times" aria-hidden="true" />
                </button>
              </header>
              <form
                className="Ika-menu-search"
                role="search"
                aria-label={translate("Search menu products", locale)}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (searchResults[0]) navigateToProduct(searchResults[0]);
                }}
              >
                <label className="Ika-menu-search-field">
                  <i className="fas fa-search" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    placeholder={translate("Search by dish or ingredient...", locale)}
                    aria-label={translate("Search menu products", locale)}
                    aria-controls="Ika-menu-search-results"
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="Ika-menu-search-submit"
                  aria-label={translate("Search", locale)}
                >
                  <i className="fas fa-search" aria-hidden="true" />
                </button>
              </form>
              <div className="Ika-menu-search-results" id="Ika-menu-search-results" aria-live="polite">
                {normalizedQuery ? searchResults.length > 0 ? (
                  <ul>
                    {searchResults.map((product) => {
                      const category = categories.find((item) => product.categories.includes(item.id));
                      return (
                        <li key={product.id}>
                          <button type="button" onClick={() => navigateToProduct(product)}>
                            <img className="Ika-menu-search-result-image" src={toLocalImageUrl(product.image)} alt="" />
                            <span className="Ika-menu-search-result-copy">
                              <span className="Ika-menu-search-result-name">{getProductName(product, locale)}</span>
                              <span className="Ika-menu-search-result-category" data-no-translate>
                                {category ? localizeCategoryName(category, locale) : ""}
                              </span>
                            </span>
                            <strong className="Ika-menu-search-result-price">{formatProductPrice(product.price, product.currency, locale)}</strong>
                            <i className="fas fa-arrow-left Ika-menu-search-result-arrow" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p>{translate("No products found", locale)}</p>
                ) : (
                  <p>{translate("Search by dish or ingredient...", locale)}</p>
                )}
              </div>
            </div>
          </dialog>
        </div>
          <nav
            ref={categoryNavRef}
            className="Ika-menu-category-nav"
            aria-label={translate("Jump to menu category", locale)}
          >
            <a
              className={categories.length === 0 ? "is-active" : undefined}
              aria-current={categories.length === 0 ? "location" : undefined}
              data-category-id="all"
              href="#Ika-full-menu-title"
              onClick={(event) => {
                event.preventDefault();
                beginManualCategoryNavigation(categories[0]?.id ?? "all");
                document.getElementById("Ika-full-menu-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              All
            </a>
            {categories.map((category, index) => {
              const translatedCategoryName = localizeCategoryName(category, locale);

              return (
                <a
                  key={category.id}
                  className={index === 0 ? "is-active" : undefined}
                  aria-current={index === 0 ? "location" : undefined}
                  data-category-id={category.id}
                  data-no-translate
                  href={`#Ika-menu-${category.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    const target = document.getElementById(`Ika-menu-${category.id}`);
                    if (!target) return;
                    beginManualCategoryNavigation(category.id);
                    window.history.pushState(null, "", `#Ika-menu-${category.id}`);
                    target.scrollIntoView({
                      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
                      block: "start",
                    });
                  }}
                >
                  {translatedCategoryName}
                </a>
              );
            })}
          </nav>
        <div className="Ika-menu-category-list">
          {categories.map((category, index) => {
            const categoryProducts = products.filter((product) => product.categories.includes(category.id));
            const titleId = `Ika-menu-title-${category.id}`;
            const translatedCategoryName = localizeCategoryName(category, locale);

            return (
              <section
                className="Ika-menu-category"
                id={`Ika-menu-${category.id}`}
                data-category-id={category.id}
                key={category.id}
                aria-labelledby={titleId}
              >
                <header className="Ika-menu-category-heading">
                  <img
                    className="Ika-menu-category-logo"
                    src="/logo.png"
                    alt=""
                    aria-hidden="true"
                  />
                  <h3 id={titleId} data-no-translate>{translatedCategoryName}</h3>
                  <p>
                    {String(categoryProducts.length).padStart(2, "0")} {translate("dishes", locale)}
                  </p>
                </header>
                <div className="Ika-product-grid Ika-home-product-grid Ika-category-product-grid">
                  {categoryProducts.map((product) => (
                    <div
                      key={product.id}
                      className="Ika-menu-product-anchor"
                      id={`Ika-menu-product-${category.id}-${product.id}`}
                    >
                      <ProductCard
                        product={product}
                        className="Ika-home-product-card Ika-menu-product-card"
                        openDetailsOnCardClick
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
